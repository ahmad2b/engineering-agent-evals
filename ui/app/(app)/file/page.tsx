import type { Metadata } from "next";
import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { safePath } from "@/lib/sources";
import { rawHref } from "@/lib/summary";
import { bytes } from "@/components/evidence";
import StlViewer from "@/components/stl-viewer";
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton, CodeBlockFooter, CodeBlockHeader, CodeBlockTitle } from "@/components/ui/code-block";

type SP = Promise<{ path?: string | string[] }>;
const fileParam = (value: string | string[] | undefined) => typeof value === "string" ? value : "";
const MAX_TEXT = 1 << 20;
const MAX_LINES = 4000;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  return { title: path.basename(fileParam((await searchParams).path) || "File") };
}

export default async function FilePage({ searchParams }: { searchParams: SP }) {
  const rel = fileParam((await searchParams).path);
  const abs = safePath(rel);
  if (!abs) {
    return (
      <p className="text-sm text-muted-foreground">
        No readable file at <span className="font-mono">{rel || "(no path)"}</span>. Only files under configured evidence roots can be opened.
      </p>
    );
  }
  const parts = rel.split("/");
  const size = fs.statSync(abs).size;
  const isStl = abs.toLowerCase().endsWith(".stl");
  const isImage = /\.(png|jpe?g|webp|gif)$/i.test(abs);
  const buf = isStl || isImage || size > MAX_TEXT ? null : fs.readFileSync(abs);
  const binary = buf ? buf.subarray(0, 8000).includes(0) : false;
  const text = buf && !binary ? buf.toString("utf8") : null;

  // Context link back to the problem or run this file belongs to.
  const back =
    parts[0] === "problems"
      ? { href: `/problems/${parts[1]}`, label: parts[1] }
      : parts[0] === "runs" && parts.length > 2
        ? { href: `/runs/${parts[1]}/${parts[2]}`, label: parts[1] }
        : null;

  return (
    <>
      <div className="text-sm text-muted-foreground">
        {back ? <Link href={back.href} className="font-mono hover:text-foreground hover:underline">{back.label}</Link> : null}
        <span aria-hidden="true"> / </span>
        <span className="font-mono">{parts.slice(back ? (parts[0] === "runs" ? 3 : 2) : 0).join("/")}</span>
      </div>
      <div className="mt-1 mb-4 flex flex-wrap items-baseline gap-3">
        <h1 className="font-mono text-lg font-semibold break-all">{path.basename(abs)}</h1>
        <span className="font-mono text-xs text-muted-foreground">{bytes(size)}</span>
        <a href={rawHref(rel)} className="text-sm text-muted-foreground hover:text-foreground hover:underline">Raw</a>
      </div>
      {isImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={rawHref(rel)} alt={`${path.basename(abs)}, as delivered`} className="max-h-[75vh] max-w-full rounded-md border bg-muted/30" />
      ) : isStl ? (
        <StlViewer url={rawHref(rel)} label={path.basename(abs)} height={560} />
      ) : text !== null ? (
        <CodeBlock size="sm">
          <CodeBlockHeader className="border-b pb-2">
            <CodeBlockTitle className="font-mono text-xs">{path.basename(abs)}</CodeBlockTitle>
            <CodeBlockActions><CodeBlockCopyButton value={text.split("\n").slice(0, MAX_LINES).join("\n")} /></CodeBlockActions>
          </CodeBlockHeader>
          <CodeBlockContent lineNumbers className="max-h-[75vh] text-[12.5px] leading-5">{text.split("\n").slice(0, MAX_LINES).join("\n")}</CodeBlockContent>
          {text.split("\n").length > MAX_LINES ? (
            <CodeBlockFooter className="border-t pt-2 font-sans text-sm">
              Showing the first {MAX_LINES.toLocaleString("en-US")} lines. Open <a href={rawHref(rel)} className="underline">Raw</a> for the rest.
            </CodeBlockFooter>
          ) : null}
        </CodeBlock>
      ) : (
        <p className="text-sm text-muted-foreground">
          {binary ? "Binary file." : `Larger than ${bytes(MAX_TEXT)}.`} Use <a href={rawHref(rel)} className="underline">Raw</a> to download it.
        </p>
      )}
    </>
  );
}
