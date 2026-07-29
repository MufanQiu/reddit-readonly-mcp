export const DEFAULT_ALLOWED_SUBREDDITS = [
  "ClaudeAI",
  "ClaudeCode",
  "OpenAI",
  "codex",
  "LocalLLaMA",
  "MachineLearning",
] as const;

export interface RedditConfig {
  allowedSubreddits: ReadonlySet<string>;
  cacheTtlMs: number;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  requestIntervalMs: number;
  userAgent: string;
  username: string;
}

function requireValue(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function parseInteger(
  raw: string | undefined,
  defaultValue: number,
  minimum: number,
  maximum: number,
): number {
  if (!raw) {
    return defaultValue;
  }
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value)) {
    throw new Error(`Expected an integer, received: ${raw}`);
  }
  return Math.min(maximum, Math.max(minimum, value));
}

export function normalizeSubreddit(value: string): string {
  return value.trim().replace(/^r\//i, "").toLowerCase();
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): RedditConfig {
  const username = requireValue(env, "REDDIT_USERNAME");
  const allowed = (env.REDDIT_ALLOWED_SUBREDDITS ??
    DEFAULT_ALLOWED_SUBREDDITS.join(","))
    .split(",")
    .map(normalizeSubreddit)
    .filter(Boolean);

  if (allowed.length === 0) {
    throw new Error("REDDIT_ALLOWED_SUBREDDITS must contain at least one subreddit");
  }

  return {
    allowedSubreddits: new Set(allowed),
    cacheTtlMs:
      parseInteger(env.REDDIT_CACHE_TTL_SECONDS, 900, 0, 3600) * 1000,
    clientId: requireValue(env, "REDDIT_CLIENT_ID"),
    clientSecret: requireValue(env, "REDDIT_CLIENT_SECRET"),
    refreshToken: requireValue(env, "REDDIT_REFRESH_TOKEN"),
    requestIntervalMs: parseInteger(
      env.REDDIT_REQUEST_INTERVAL_MS,
      1100,
      1000,
      60_000,
    ),
    userAgent:
      env.REDDIT_USER_AGENT?.trim() ||
      `reddit-readonly-mcp/0.1.0 by u/${username}`,
    username,
  };
}
