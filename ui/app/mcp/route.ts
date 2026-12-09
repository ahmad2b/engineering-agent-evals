// Streamable HTTP MCP endpoint for agents on this machine. proxy.ts has already checked loopback and the bearer token.
// Sessions are kept in memory so each client's self-reported name and version (from initialize) can be recorded as metadata.
import { randomUUID } from "node:crypto";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/server";
import { createServer } from "@/lib/mcp";
import { mcpRefusal } from "@/lib/trust";

export const dynamic = "force-dynamic";

type Session = { transport: WebStandardStreamableHTTPServerTransport; seen: number };
const IDLE_MS = 6 * 60 * 60 * 1000;
const MAX_SESSIONS = 64;
const store = globalThis as typeof globalThis & { __evalsMcp?: Map<string, Session> };
const sessions = (store.__evalsMcp ??= new Map());

function prune() {
  const now = Date.now();
  for (const [id, s] of sessions) if (now - s.seen > IDLE_MS) { sessions.delete(id); void s.transport.close(); }
}

const rpcError = (status: number, message: string) =>
  Response.json({ jsonrpc: "2.0", id: null, error: { code: -32000, message } }, { status });

async function handle(request: Request) {
  const refusal = mcpRefusal(request.headers);
  if (refusal) return rpcError(401, refusal);
  prune();
  const id = request.headers.get("mcp-session-id");
  if (id) {
    const session = sessions.get(id);
    if (!session) return rpcError(404, "Session not found. Reconnect.");
    session.seen = Date.now();
    return session.transport.handleRequest(request);
  }
  if (request.method !== "POST") return rpcError(400, "Start with an initialize request.");
  const body = await request.json().catch(() => null);
  const messages = Array.isArray(body) ? body : [body];
  if (!messages.some((m) => m && m.method === "initialize")) return rpcError(400, "Missing session. Start with an initialize request.");
  if (sessions.size >= MAX_SESSIONS) return rpcError(503, "Too many open MCP sessions. Restart the workspace.");
  const transport: WebStandardStreamableHTTPServerTransport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: () => randomUUID(),
    enableJsonResponse: true,
    onsessioninitialized: (sid) => { sessions.set(sid, { transport, seen: Date.now() }); },
    onsessionclosed: (sid) => { sessions.delete(sid); },
  });
  const server = createServer(() => {
    const info = server.server.getClientVersion();
    return info ? { name: info.name, ...(info.version ? { version: info.version } : {}) } : undefined;
  });
  await server.connect(transport);
  return transport.handleRequest(request, { parsedBody: body });
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
