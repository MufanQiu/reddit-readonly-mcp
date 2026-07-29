interface RedditListingChild {
  data?: Record<string, unknown>;
  kind?: string;
}

interface RedditListing {
  data?: {
    children?: RedditListingChild[];
  };
}

function numberValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function createdAt(value: unknown): string | null {
  const seconds = numberValue(value);
  return seconds === null ? null : new Date(seconds * 1000).toISOString();
}

export function normalizePost(data: Record<string, unknown>) {
  const permalink = stringValue(data.permalink);
  return {
    author: stringValue(data.author) || null,
    body: stringValue(data.selftext),
    created_at: createdAt(data.created_utc),
    id: stringValue(data.id),
    num_comments: numberValue(data.num_comments),
    permalink: permalink ? `https://www.reddit.com${permalink}` : null,
    score: numberValue(data.score),
    subreddit: stringValue(data.subreddit),
    title: stringValue(data.title),
    upvote_ratio: numberValue(data.upvote_ratio),
    url: stringValue(data.url) || null,
  };
}

export function normalizeListing(value: unknown) {
  const listing = value as RedditListing;
  return (listing.data?.children ?? [])
    .filter((child) => child.kind === "t3" && child.data)
    .map((child) => normalizePost(child.data ?? {}));
}

export interface NormalizedComment {
  author: string | null;
  body: string;
  created_at: string | null;
  id: string;
  permalink: string | null;
  replies: NormalizedComment[];
  score: number | null;
}

export function normalizeComments(
  value: unknown,
  maxDepth: number,
  currentDepth = 0,
): NormalizedComment[] {
  if (currentDepth >= maxDepth) {
    return [];
  }

  const listing = value as RedditListing;
  return (listing.data?.children ?? [])
    .filter((child) => child.kind === "t1" && child.data)
    .map((child) => {
      const data = child.data ?? {};
      const permalink = stringValue(data.permalink);
      const replies =
        typeof data.replies === "object" && data.replies !== null
          ? normalizeComments(data.replies, maxDepth, currentDepth + 1)
          : [];
      return {
        author: stringValue(data.author) || null,
        body: stringValue(data.body),
        created_at: createdAt(data.created_utc),
        id: stringValue(data.id),
        permalink: permalink ? `https://www.reddit.com${permalink}` : null,
        replies,
        score: numberValue(data.score),
      };
    });
}
