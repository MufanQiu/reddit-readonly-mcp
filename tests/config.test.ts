import { describe, expect, it } from "vitest";

import { loadConfig, normalizeSubreddit } from "../src/config.js";

const required = {
  REDDIT_CLIENT_ID: "client",
  REDDIT_CLIENT_SECRET: "secret",
  REDDIT_USERNAME: "reader",
};

describe("loadConfig", () => {
  it("allows all public subreddits by default", () => {
    const config = loadConfig(required);
    expect(config.allowAllPublicSubreddits).toBe(true);
    expect([...config.allowedSubreddits]).toEqual([]);
  });

  it("supports an explicit operator allowlist", () => {
    const config = loadConfig({
      ...required,
      REDDIT_ALLOWED_SUBREDDITS: "r/ClaudeCode, OpenAI",
    });
    expect(config.allowAllPublicSubreddits).toBe(false);
    expect([...config.allowedSubreddits]).toEqual(["claudecode", "openai"]);
  });

  it("caps cache lifetime at one hour", () => {
    const config = loadConfig({
      ...required,
      REDDIT_CACHE_TTL_SECONDS: "999999",
    });
    expect(config.cacheTtlMs).toBe(3_600_000);
  });

  it("enforces a minimum request interval", () => {
    const config = loadConfig({
      ...required,
      REDDIT_REQUEST_INTERVAL_MS: "1",
    });
    expect(config.requestIntervalMs).toBe(1000);
  });

  it("normalizes r/ prefixes and case", () => {
    expect(normalizeSubreddit(" r/ClaudeCode ")).toBe("claudecode");
  });
});
