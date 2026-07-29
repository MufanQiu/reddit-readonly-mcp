import { afterEach, describe, expect, it, vi } from "vitest";

import type { RedditConfig } from "../src/config.js";
import { RedditClient } from "../src/reddit-client.js";

const config: RedditConfig = {
  allowAllPublicSubreddits: false,
  allowedSubreddits: new Set(["claudecode"]),
  cacheTtlMs: 0,
  clientId: "client",
  clientSecret: "secret",
  requestIntervalMs: 1000,
  userAgent: "reddit-readonly-mcp/test by u/reader",
  username: "reader",
};

describe("RedditClient policy boundaries", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("rejects disallowed subreddits before making a network request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      new RedditClient(config).getPost(
        "https://www.reddit.com/r/OpenAI/comments/abc123/example/",
      ),
    ).rejects.toThrow("outside REDDIT_ALLOWED_SUBREDDITS");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a post ID that resolves outside the subreddit in the URL", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "token",
            expires_in: 3600,
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              data: {
                children: [
                  {
                    data: {
                      id: "abc123",
                      subreddit: "OpenAI",
                    },
                    kind: "t3",
                  },
                ],
              },
            },
            { data: { children: [] } },
          ]),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      new RedditClient(config).getPost(
        "https://www.reddit.com/r/ClaudeCode/comments/abc123/example/",
      ),
    ).rejects.toThrow("outside REDDIT_ALLOWED_SUBREDDITS");
  });

  it("accepts any public subreddit when wildcard access is configured", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "token",
            expires_in: 3600,
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              data: {
                children: [
                  {
                    data: {
                      id: "abc123",
                      subreddit: "OpenAI",
                    },
                    kind: "t3",
                  },
                ],
              },
            },
            { data: { children: [] } },
          ]),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await new RedditClient({
      ...config,
      allowAllPublicSubreddits: true,
      allowedSubreddits: new Set(),
    }).getPost(
      "https://www.reddit.com/r/OpenAI/comments/abc123/example/",
    );

    expect(result).toMatchObject({
      id: "abc123",
      subreddit: "OpenAI",
    });
    expect(fetchMock.mock.calls[0]?.[1]?.body?.toString()).toContain(
      "grant_type=client_credentials",
    );
  });
});
