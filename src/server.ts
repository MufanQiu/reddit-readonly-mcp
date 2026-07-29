import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import type { RedditClient } from "./reddit-client.js";

type RedditReader = Pick<
  RedditClient,
  "getComments" | "getPost" | "listSubreddit" | "searchPosts"
>;

function textResult(value: unknown) {
  return {
    content: [
      {
        text: JSON.stringify(value, null, 2),
        type: "text" as const,
      },
    ],
  };
}

function errorResult(error: unknown) {
  return {
    content: [
      {
        text: error instanceof Error ? error.message : String(error),
        type: "text" as const,
      },
    ],
    isError: true,
  };
}

export function createServer(client: RedditReader): McpServer {
  const server = new McpServer({
    name: "reddit-readonly-mcp",
    version: "0.1.0",
  });

  server.registerTool(
    "list_subreddit",
    {
      description: "List public posts from one approved subreddit.",
      inputSchema: {
        limit: z.number().int().min(1).max(25).default(10),
        sort: z
          .enum(["hot", "new", "rising", "top", "controversial"])
          .default("hot"),
        subreddit: z.string().min(1),
        time_filter: z
          .enum(["hour", "day", "week", "month", "year", "all"])
          .default("week"),
      },
    },
    async ({ limit, sort, subreddit, time_filter }) => {
      try {
        return textResult(
          await client.listSubreddit({
            limit,
            sort,
            subreddit,
            timeFilter: time_filter,
          }),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "search_posts",
    {
      description: "Search public posts inside one approved subreddit.",
      inputSchema: {
        limit: z.number().int().min(1).max(25).default(10),
        query: z.string().min(1).max(300),
        sort: z
          .enum(["relevance", "hot", "top", "new", "comments"])
          .default("relevance"),
        subreddit: z.string().min(1),
        time_filter: z
          .enum(["hour", "day", "week", "month", "year", "all"])
          .default("year"),
      },
    },
    async ({ limit, query, sort, subreddit, time_filter }) => {
      try {
        return textResult(
          await client.searchPosts({
            limit,
            query,
            sort,
            subreddit,
            timeFilter: time_filter,
          }),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "get_post",
    {
      description: "Get one public post from an approved Reddit permalink.",
      inputSchema: {
        post_url: z.string().url(),
      },
    },
    async ({ post_url }) => {
      try {
        return textResult(await client.getPost(post_url));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "get_comments",
    {
      description:
        "Get a bounded public comment tree from an approved Reddit permalink.",
      inputSchema: {
        depth: z.number().int().min(1).max(5).default(3),
        limit: z.number().int().min(1).max(50).default(25),
        post_url: z.string().url(),
        sort: z
          .enum(["confidence", "top", "new", "controversial", "old", "qa"])
          .default("confidence"),
      },
    },
    async ({ depth, limit, post_url, sort }) => {
      try {
        return textResult(
          await client.getComments({
            depth,
            limit,
            postUrl: post_url,
            sort,
          }),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  return server;
}
