import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it } from "vitest";

import { createServer } from "../src/server.js";

const readers = {
  getComments: async () => [],
  getPost: async () => ({ id: "post" }),
  listSubreddit: async () => [],
  searchPosts: async () => [],
};

describe("MCP surface", () => {
  const open: Array<{ close: () => Promise<void> }> = [];

  afterEach(async () => {
    await Promise.all(open.splice(0).map((value) => value.close()));
  });

  it("exposes only the four read-only tools", async () => {
    const server = createServer(readers);
    const client = new Client({
      name: "test-client",
      version: "0.1.0",
    });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();

    open.push(client, server);
    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);

    const result = await client.listTools();
    expect(result.tools.map((tool) => tool.name).sort()).toEqual([
      "get_comments",
      "get_post",
      "list_subreddit",
      "search_posts",
    ]);
  });
});
