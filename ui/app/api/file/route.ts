import fs from "node:fs";
import { safePath } from "@/lib/repo";

// Raw bytes of one file under problems/ or runs/ (used by the STL viewer and "Raw" links). Read-only.
export async function GET(req: Request) {
  const rel = new URL(req.url).searchParams.get("path") ?? "";
  const abs = safePath(rel);
  if (!abs) return new Response("Not found", { status: 404 });
  const type = abs.endsWith(".json") ? "application/json" : abs.endsWith(".stl") ? "model/stl" : "text/plain; charset=utf-8";
  return new Response(fs.readFileSync(abs), {
    headers: { "content-type": type, "x-content-type-options": "nosniff", "cache-control": "no-store" },
  });
}
