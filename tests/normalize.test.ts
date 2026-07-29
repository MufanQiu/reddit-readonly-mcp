import { describe, expect, it } from "vitest";

import { normalizeComments, normalizeListing } from "../src/normalize.js";

describe("response normalization", () => {
  it("keeps source attribution on posts", () => {
    const posts = normalizeListing({
      data: {
        children: [
          {
            kind: "t3",
            data: {
              author: "example",
              created_utc: 1_700_000_000,
              id: "abc",
              num_comments: 3,
              permalink: "/r/test/comments/abc/title/",
              score: 7,
              selftext: "Body",
              subreddit: "test",
              title: "Title",
              upvote_ratio: 0.9,
              url: "https://example.com",
            },
          },
        ],
      },
    });

    expect(posts[0]).toMatchObject({
      author: "example",
      permalink: "https://www.reddit.com/r/test/comments/abc/title/",
      title: "Title",
    });
  });

  it("bounds comment recursion by depth", () => {
    const nested = {
      data: {
        children: [
          {
            kind: "t1",
            data: {
              body: "root",
              id: "one",
              replies: {
                data: {
                  children: [
                    {
                      kind: "t1",
                      data: {
                        body: "child",
                        id: "two",
                      },
                    },
                  ],
                },
              },
            },
          },
        ],
      },
    };

    expect(normalizeComments(nested, 1)[0]?.replies).toEqual([]);
    expect(normalizeComments(nested, 2)[0]?.replies[0]?.body).toBe("child");
  });
});
