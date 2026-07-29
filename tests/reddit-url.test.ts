import { describe, expect, it } from "vitest";

import { parseRedditPostUrl } from "../src/reddit-url.js";

describe("parseRedditPostUrl", () => {
  it("parses a standard Reddit permalink", () => {
    expect(
      parseRedditPostUrl(
        "https://www.reddit.com/r/ClaudeCode/comments/abc123/example/",
      ),
    ).toEqual({
      postId: "abc123",
      subreddit: "claudecode",
    });
  });

  it("rejects non-Reddit hosts", () => {
    expect(() =>
      parseRedditPostUrl(
        "https://example.com/r/ClaudeCode/comments/abc123/example/",
      ),
    ).toThrow("approved reddit.com hostname");
  });

  it("rejects profile and listing URLs", () => {
    expect(() =>
      parseRedditPostUrl("https://www.reddit.com/r/ClaudeCode/"),
    ).toThrow("must point to a Reddit post");
  });
});
