#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import axios from "axios";

const NASA_API_KEY = process.env.NASA_API_KEY;

async function fetchNasaPicOfDay(date: string | undefined, apiKey: string) {
  try {
    const response = await axios.get(
      `https://api.nasa.gov/planetary/apod?api_key=${apiKey}${
        date ? `&date=${date}` : ""
      }`
    );
    return {
      title: response.data.title,
      explanation: response.data.explanation,
      url: response.data.url,
      date: response.data.date,
      copyright: response.data.copyright || "Public Domain",
    };
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw new Error(
        `Failed to fetch NASA picture of the day: ${error.message}`
      );
    }
    throw new Error("Failed to fetch NASA picture of the day");
  }
}

const server = new Server(
  {
    name: "nasa-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "nasa-picture-of-the-day",
        description: "Fetches the NASA picture of the day for a given date",
        inputSchema: {
          type: "object",
          properties: {
            date: {
              type: "string",
              description:
                "The date to fetch the picture of the day for, in YYYY-MM-DD format",
            },
          },
        },
      },
      {
        name: "get-current-date",
        description: "Get the current date",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === "nasa-picture-of-the-day") {
    if (!NASA_API_KEY) {
      throw new Error("NASA API key is not set");
    }
    const date = args?.date as string | undefined;
    const result = await fetchNasaPicOfDay(date, NASA_API_KEY);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } else if (name === "get-current-date") {
    const currentDate = new Date().toISOString().split("T")[0];
    return {
      content: [
        {
          type: "text",
          text: currentDate,
        },
      ],
    };
  } else {
    throw new Error(`Unknown tool: ${name}`);
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("NASA MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Error running MCP server:", error);
  process.exit(1);
});