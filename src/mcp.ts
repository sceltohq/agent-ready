import { createServer as createHttpServer } from "node:http";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { checkStore } from "./check.js";
import { DEFAULT_MAX_PRODUCTS, MAX_PRODUCTS_LIMIT, VERSION } from "./config.js";
import { explainFix, FIX_CATALOG } from "./fixes.js";
import { formatMarkdown } from "./report.js";

export function createMcpServer(): McpServer {
  const server = new McpServer(
    { name: "agent-ready", version: VERSION },
    {
      instructions:
        "Checks how ready an online store is for AI shopping agents: access, product data, policies and agent files. The score shows what agents can read, not how they rank or recommend stores.",
    },
  );

  server.registerTool(
    "check_store",
    {
      title: "Check a store's agent readiness",
      description:
        "Checks whether AI shopping agents can get into an online store, read its product facts and policies, and find its agent files. Returns a 0-100 score, category subscores and ranked fixes tailored to the store's platform. Uses about 30 public HTTP requests; takes 10-60 seconds.",
      inputSchema: {
        url: z.string().min(3).describe("Store homepage URL, e.g. https://example-store.com"),
        max_products: z
          .number()
          .int()
          .min(1)
          .max(MAX_PRODUCTS_LIMIT)
          .optional()
          .describe(`Product pages to sample (default ${DEFAULT_MAX_PRODUCTS})`),
      },
      annotations: { readOnlyHint: true, openWorldHint: true, idempotentHint: true },
    },
    async ({ url, max_products }) => {
      try {
        const result = await checkStore(url, { maxProducts: max_products });
        return {
          content: [
            { type: "text", text: formatMarkdown(result, 7) },
            { type: "text", text: JSON.stringify(result) },
          ],
          structuredContent: result as unknown as Record<string, unknown>,
        };
      } catch (err) {
        return { isError: true, content: [{ type: "text", text: `Check failed: ${err instanceof Error ? err.message : String(err)}` }] };
      }
    },
  );

  server.registerTool(
    "explain_fix",
    {
      title: "Explain a fix",
      description: `Explains one fix from check_store: why it matters and how to do it on Shopify, WooCommerce, Wix, Tiendanube/Nuvemshop or any platform. Fix ids: ${FIX_CATALOG.map((f) => f.id).join(", ")}.`,
      inputSchema: { fix_id: z.string().describe("Fix id from check_store results, e.g. add-gtin") },
      annotations: { readOnlyHint: true, openWorldHint: false, idempotentHint: true },
    },
    async ({ fix_id }) => {
      const text = explainFix(fix_id.trim());
      if (!text)
        return { isError: true, content: [{ type: "text", text: `Unknown fix id "${fix_id}". Known ids: ${FIX_CATALOG.map((f) => f.id).join(", ")}` }] };
      return { content: [{ type: "text", text }] };
    },
  );
  return server;
}

export async function runStdio(): Promise<void> {
  const server = createMcpServer();
  await server.connect(new StdioServerTransport());
}

/** Stateless Streamable HTTP endpoint at /mcp (for clients that need a URL, e.g. ChatGPT developer mode via a tunnel). */
export async function runHttp(port: number, host = "127.0.0.1"): Promise<void> {
  const http = createHttpServer(async (req, res) => {
    if (!req.url?.startsWith("/mcp")) {
      res.writeHead(404, { "content-type": "text/plain" }).end("agent-ready MCP server: use /mcp");
      return;
    }
    if (req.method !== "POST") {
      res.writeHead(405, { "content-type": "application/json" }).end(
        JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed (stateless server: POST only)" }, id: null }),
      );
      return;
    }
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    let body: unknown;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      res.writeHead(400).end();
      return;
    }
    const server = createMcpServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  });
  await new Promise<void>((resolve) => http.listen(port, host, resolve));
  process.stderr.write(`agent-ready MCP server listening on http://${host}:${port}/mcp\n`);
}
