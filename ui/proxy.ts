import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, allowedHost, mcpRefusal, refusal, sameSecret } from "@/lib/trust";

// Every request passes the trust boundary in lib/trust.ts. Without EVALS_TOKEN (npm run dev, EVALS_CONFIG use) it is a no-op.
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/mcp") {  // agents, not browsers: bearer token instead of the session cookie
    const reason = mcpRefusal(request.headers);
    return reason ? NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: reason } }, { status: 401 }) : NextResponse.next();
  }
  if (!process.env.EVALS_TOKEN) return NextResponse.next();
  const url = request.nextUrl;
  const offered = url.searchParams.get("token");
  if (offered !== null && allowedHost(request.headers.get("host")) && sameSecret(offered)) {
    // Exchange the launch link's token for a cookie, and drop it from the address bar and history.
    const clean = url.clone();
    clean.searchParams.delete("token");
    const response = NextResponse.redirect(clean, 303);
    response.cookies.set(COOKIE, offered, { httpOnly: true, sameSite: "strict", path: "/" });
    return response;
  }
  const reason = refusal(request.method, request.headers, request.cookies.get(COOKIE)?.value);
  if (!reason) return NextResponse.next();
  return new NextResponse(
    `<!doctype html><meta charset="utf-8"><title>Engineering Evals</title>
<body style="font:14px system-ui;margin:3rem;max-width:40rem"><h1 style="font-size:18px">Workspace locked</h1><p>${reason}</p>
<p>Run <code>./evals start</code> in the foundation checkout and use the link it prints.</p></body>`,
    { status: 403, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"] };
