#!/usr/bin/env node

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { loadConfig } from "./config.js";
import { RedditClient } from "./reddit-client.js";
import { createServer } from "./server.js";

const client = new RedditClient(loadConfig());
await createServer(client).connect(new StdioServerTransport());
