import { normalizeSubreddit } from "./config.js";

export interface RedditPostReference {
  postId: string;
  subreddit: string;
}

const ALLOWED_HOSTS = new Set([
  "reddit.com",
  "www.reddit.com",
  "old.reddit.com",
  "new.reddit.com",
  "np.reddit.com",
  "m.reddit.com",
]);

export function parseRedditPostUrl(value: string): RedditPostReference {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("A full Reddit post URL is required");
  }

  if (!ALLOWED_HOSTS.has(url.hostname.toLowerCase())) {
    throw new Error("URL must use an approved reddit.com hostname");
  }

  const match = url.pathname.match(
    /^\/r\/([^/]+)\/comments\/([a-z0-9]+)(?:\/|$)/i,
  );
  if (!match?.[1] || !match[2]) {
    throw new Error("URL must point to a Reddit post under /r/<subreddit>/comments/<id>");
  }

  return {
    postId: match[2].toLowerCase(),
    subreddit: normalizeSubreddit(match[1]),
  };
}
