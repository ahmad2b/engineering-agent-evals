import fs from "node:fs";
import { safePath } from "@/lib/sources";

// Raw bytes of one file under a configured evidence root (used by the STL viewer and "Raw" links). Read-only.
export async function GET(req: Request) {
  const rel = new URL(req.url).searchParams.get("path") ?? "";
  const abs = safePath(rel);
  if (!abs) return new Response("Not found", { status: 404 });
  const ext = abs.split(".").pop()?.toLowerCase() ?? "";
  const TYPES: Record<string, string> = { json: "application/json", stl: "model/stl", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" };
  // SVG is served as text so a delivered file can never run script in this origin.
  const type = TYPES[ext] ?? "text/plain; charset=utf-8";
  return new Response(fs.readFileSync(abs), {
    headers: { "content-type": type, "x-content-type-options": "nosniff", "cache-control": "no-store" },
  });
}
