// The workspace's trust boundary, shared by proxy.ts (every request) and the action route handlers (checked again).
// Only a workspace started by `./evals start` has a token; without one the workspace is read-only, as before.
import { createHash, timingSafeEqual } from "node:crypto";

export const COOKIE = "evals_session";

const token = () => process.env.EVALS_TOKEN || "";
const port = () => process.env.EVALS_PORT || "";

/** True only in a workspace started by `./evals start` with a project: the one mode that may write. */
export const actionsEnabled = () => !!token() && !!process.env.EVALS_PROJECT;

export function sameSecret(value: string | undefined | null, expected = token()) {
  if (!expected || !value) return false;
  const a = createHash("sha256").update(value).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** DNS rebinding defence: the browser must have addressed this server by its loopback name and port. */
export function allowedHost(host: string | null) {
  const p = port();
  return !!host && !!p && (host === `127.0.0.1:${p}` || host === `localhost:${p}`);
}

type Headers = { get(name: string): string | null };

/** Why a request may not proceed, or null. Writes also need a same-origin browser request. */
export function refusal(method: string, headers: Headers, cookie: string | undefined): string | null {
  if (!token()) return null;
  const host = headers.get("host");
  if (!allowedHost(host)) return "This workspace answers only on its loopback address.";
  if (!sameSecret(cookie)) return "Open the workspace with the link printed by ./evals start.";
  if (method !== "GET" && method !== "HEAD") {
    if (headers.get("origin") !== `http://${host}`) return "Cross-origin request refused.";
    const site = headers.get("sec-fetch-site");
    if (site && site !== "same-origin") return "Cross-site request refused.";
  }
  return null;
}

/** The MCP endpoint's own check: loopback only, a bearer token (persisted per project, so agent configs survive restarts),
 * and no browser origin other than the workspace itself. Remote access through a tunnel is future work. */
export function mcpRefusal(headers: Headers): string | null {
  const expected = process.env.EVALS_MCP_TOKEN || "";
  if (!expected || !actionsEnabled()) return "Start the workspace with ./evals start to use MCP.";
  const host = headers.get("host");
  if (!allowedHost(host)) return "This MCP endpoint answers only on its loopback address.";
  const origin = headers.get("origin");
  if (origin && origin !== `http://${host}`) return "Cross-origin request refused.";
  const auth = headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ") || !sameSecret(auth.slice(7).trim(), expected)) return "Missing or wrong bearer token. Copy it from the workspace's Connect page.";
  return null;
}
