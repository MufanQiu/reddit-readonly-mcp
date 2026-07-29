import { MemoryCache } from "./cache.js";
import {
  normalizeSubreddit,
  type RedditConfig,
} from "./config.js";
import {
  normalizeComments,
  normalizeListing,
  normalizePost,
} from "./normalize.js";
import { parseRedditPostUrl } from "./reddit-url.js";

type Sort = "hot" | "new" | "rising" | "top" | "controversial";
type TimeFilter = "hour" | "day" | "week" | "month" | "year" | "all";

interface AccessToken {
  expiresAt: number;
  value: string;
}

interface RedditListingResponse {
  data?: {
    children?: Array<{
      data?: Record<string, unknown>;
      kind?: string;
    }>;
  };
}

export class RedditClient {
  readonly #cache: MemoryCache;
  #nextRequestAt = 0;
  #requestChain: Promise<unknown> = Promise.resolve();
  #token?: AccessToken;

  constructor(private readonly config: RedditConfig) {
    this.#cache = new MemoryCache(config.cacheTtlMs);
  }

  async listSubreddit(input: {
    limit: number;
    sort: Sort;
    subreddit: string;
    timeFilter: TimeFilter;
  }) {
    const subreddit = this.assertAllowed(input.subreddit);
    const params = new URLSearchParams({
      limit: String(input.limit),
      raw_json: "1",
    });
    if (input.sort === "top" || input.sort === "controversial") {
      params.set("t", input.timeFilter);
    }
    const value = await this.request<RedditListingResponse>(
      `/r/${encodeURIComponent(subreddit)}/${input.sort}`,
      params,
    );
    return normalizeListing(value);
  }

  async searchPosts(input: {
    limit: number;
    query: string;
    sort: "relevance" | "hot" | "top" | "new" | "comments";
    subreddit: string;
    timeFilter: TimeFilter;
  }) {
    const subreddit = this.assertAllowed(input.subreddit);
    const params = new URLSearchParams({
      limit: String(input.limit),
      q: input.query,
      raw_json: "1",
      restrict_sr: "1",
      sort: input.sort,
      t: input.timeFilter,
    });
    const value = await this.request<RedditListingResponse>(
      `/r/${encodeURIComponent(subreddit)}/search`,
      params,
    );
    return normalizeListing(value);
  }

  async getPost(postUrl: string) {
    const reference = this.assertAllowedReference(postUrl);
    const params = new URLSearchParams({
      limit: "1",
      raw_json: "1",
    });
    const value = await this.request<unknown[]>(
      `/comments/${reference.postId}`,
      params,
    );
    const post = this.validateReturnedPost(value, reference.subreddit);
    return normalizePost(post);
  }

  async getComments(input: {
    depth: number;
    limit: number;
    postUrl: string;
    sort: "confidence" | "top" | "new" | "controversial" | "old" | "qa";
  }) {
    const reference = this.assertAllowedReference(input.postUrl);
    const params = new URLSearchParams({
      depth: String(input.depth),
      limit: String(input.limit),
      raw_json: "1",
      sort: input.sort,
    });
    const value = await this.request<unknown[]>(
      `/comments/${reference.postId}`,
      params,
    );
    this.validateReturnedPost(value, reference.subreddit);
    return normalizeComments(value[1], input.depth);
  }

  private assertAllowed(value: string): string {
    const subreddit = normalizeSubreddit(value);
    if (
      !this.config.allowAllPublicSubreddits &&
      !this.config.allowedSubreddits.has(subreddit)
    ) {
      throw new Error(
        `Subreddit r/${subreddit} is outside REDDIT_ALLOWED_SUBREDDITS`,
      );
    }
    return subreddit;
  }

  private assertAllowedReference(postUrl: string) {
    const reference = parseRedditPostUrl(postUrl);
    this.assertAllowed(reference.subreddit);
    return reference;
  }

  private validateReturnedPost(
    value: unknown[],
    expectedSubreddit: string,
  ): Record<string, unknown> {
    const postListing = value[0] as RedditListingResponse | undefined;
    const post = postListing?.data?.children?.[0]?.data;
    if (!post) {
      throw new Error("Reddit did not return the requested post");
    }

    const returnedSubreddit = this.assertAllowed(String(post.subreddit ?? ""));
    if (returnedSubreddit !== expectedSubreddit) {
      throw new Error("Returned post does not match the supplied Reddit permalink");
    }
    return post;
  }

  private async getAccessToken(forceRefresh = false): Promise<string> {
    if (
      !forceRefresh &&
      this.#token &&
      this.#token.expiresAt > Date.now() + 60_000
    ) {
      return this.#token.value;
    }

    const credentials = Buffer.from(
      `${this.config.clientId}:${this.config.clientSecret}`,
    ).toString("base64");
    const response = await fetch("https://www.reddit.com/api/v1/access_token", {
      body: new URLSearchParams({
        grant_type: "client_credentials",
      }),
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": this.config.userAgent,
      },
      method: "POST",
    });

    if (!response.ok) {
      throw new Error(`Reddit OAuth token exchange failed (${response.status})`);
    }

    const body = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!body.access_token) {
      throw new Error("Reddit OAuth response did not include an access token");
    }

    this.#token = {
      expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
      value: body.access_token,
    };
    return this.#token.value;
  }

  private async request<T>(
    path: string,
    params: URLSearchParams,
  ): Promise<T> {
    const cacheKey = `${path}?${params.toString()}`;
    const cached = this.#cache.get<T>(cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    return this.schedule(async () => {
      let token = await this.getAccessToken();
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const response = await fetch(
          `https://oauth.reddit.com${path}?${params.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "User-Agent": this.config.userAgent,
            },
          },
        );

        if (response.status === 401 && attempt === 0) {
          token = await this.getAccessToken(true);
          continue;
        }

        if (response.status === 429 && attempt === 0) {
          const retryAfter = Number.parseInt(
            response.headers.get("retry-after") ?? "2",
            10,
          );
          await new Promise((resolve) =>
            setTimeout(resolve, Math.min(Math.max(retryAfter, 1), 60) * 1000),
          );
          continue;
        }

        if (!response.ok) {
          throw new Error(`Reddit API request failed (${response.status})`);
        }

        const value = (await response.json()) as T;
        this.#cache.set(cacheKey, value);
        return value;
      }
      throw new Error("Reddit API request failed after one retry");
    });
  }

  private schedule<T>(operation: () => Promise<T>): Promise<T> {
    const scheduled = this.#requestChain.then(async () => {
      const waitMs = Math.max(0, this.#nextRequestAt - Date.now());
      if (waitMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
      this.#nextRequestAt = Date.now() + this.config.requestIntervalMs;
      return operation();
    });
    this.#requestChain = scheduled.then(
      () => undefined,
      () => undefined,
    );
    return scheduled;
  }
}
