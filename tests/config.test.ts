import { describe, expect, it } from "vitest";

import {
  DEFAULT_ALLOWED_SUBREDDITS,
  loadConfig,
  normalizeSubreddit,
} from "../src/config.js";

const required = {
  REDDIT_CLIENT_ID: "client",
  REDDIT_CLIENT_SECRET: "secret",
  REDDIT_REFRESH_TOKEN: "refresh",
  REDDIT_USERNAME: "reader",
};

describe("loadConfig", () => {
  it("uses a conservative default allowlist", () => {
    const config = loadConfig(required);
    expect([...config.allowedSubreddits]).toEqual(
      DEFAULT_ALLOWED_SUBREDDITS.map((value) => value.toLowerCase()),
    );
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
