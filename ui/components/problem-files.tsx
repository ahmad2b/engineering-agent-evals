"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Container, File, FileCode, FileCog, FileJson, FileSpreadsheet, FileTerminal, FileText, Pencil, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Command } from "@/components/command";
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton, CodeBlockHeader, CodeBlockTitle } from "@/components/ui/code-block";

export type ProblemFile = { file: string; label: string; purpose: string; content: string | null; change?: string; editable?: boolean };

/** The icon for a file, by its type. */
function FileIcon({ file, className }: { file: string; className?: string }) {
  const name = file.split("/").pop()!;
  const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
  const Icon = name === "Dockerfile" ? Container
    : ext === "md" ? FileText
    : ext === "json" ? FileJson
    : ext === "py" || ext === "ts" || ext === "js" ? FileCode
    : ext === "toml" || ext === "yaml" || ext === "yml" ? FileCog
    : ext === "csv" || ext === "tsv" ? FileSpreadsheet
    : ext === "sh" ? FileTerminal
    : File;
  return <Icon className={className} aria-hidden="true" />;
}

/** The problem's files as cards; each opens a side panel with its content and how to change it. */
export function ProblemFiles({ files, problem }: { files: ProblemFile[]; problem: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [open, setOpen] = useState<ProblemFile | null>(null);
  const [draft, setDraft] = useState<string | null>(null);   // non-null while editing
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const show = (f: ProblemFile) => { setOpen(f); setDraft(null); setError(""); ref.current?.showModal(); };

  async function save() {
    if (!open || draft === null) return;
    setBusy(true); setError("");
    const data = new FormData();
    data.append("file", open.file);
    data.append("content", draft);
    try {
      const response = await fetch(`/api/problems/${problem}/file`, { method: "POST", body: data });
      const body = await response.json().catch(() => ({}));
      if (body.location) {
        setOpen({ ...open, content: draft });
        setDraft(null);
        router.refresh();
      } else setError(body.error ?? `Not saved (${response.status}).`);
    } catch {
      setError("The workspace did not respond. Is ./evals start still running?");
    }
    setBusy(false);
  }
  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {files.map((f) => (
          <li key={f.file}>
            <button type="button" onClick={() => show(f)} disabled={f.content === null}
              className="flex h-full w-full items-start gap-3 rounded-lg border p-4 text-left transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50">
              <FileIcon file={f.file} className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{f.label}</span>
                <span className="block truncate font-mono text-xs text-muted-foreground">{f.file}</span>
                <span className="mt-1 block text-xs text-pretty text-muted-foreground">{f.content === null ? "Not present" : f.purpose}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <dialog ref={ref} aria-label={open?.label ?? "File"} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} onClose={() => { setOpen(null); setDraft(null); }}
        className="my-0 mr-0 ml-auto h-dvh max-h-dvh w-[min(46rem,100vw)] overflow-y-auto border-l bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/40">
        {open ? (
          <div className="flex min-h-full flex-col">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b bg-background px-6 py-4">
              <div className="flex min-w-0 items-start gap-3">
                <FileIcon file={open.file} className="mt-1 size-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold tracking-tight">{open.label}</h2>
                  <p className="truncate font-mono text-xs text-muted-foreground">{open.file}</p>
                </div>
              </div>
              <button type="button" onClick={() => ref.current?.close()} aria-label="Close"
                className="-mr-2 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                <X className="size-4" />
              </button>
            </div>
            <div className="grid gap-5 px-6 py-5">
              <p className="text-sm text-pretty text-muted-foreground">{open.purpose}</p>
              {draft === null ? (
                <CodeBlock size="sm">
                  <CodeBlockHeader className="border-b pb-2">
                    <CodeBlockTitle className="font-mono text-xs">{open.file.split("/").pop()}</CodeBlockTitle>
                    <CodeBlockActions>
                      {open.editable ? (
                        <button type="button" onClick={() => setDraft(open.content ?? "")}
                          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-7 px-2 text-xs")}>
                          <Pencil aria-hidden="true" /> Edit
                        </button>
                      ) : null}
                      <CodeBlockCopyButton value={open.content ?? ""} />
                    </CodeBlockActions>
                  </CodeBlockHeader>
                  <CodeBlockContent lineNumbers className="max-h-[60vh] text-[12.5px]">{open.content ?? ""}</CodeBlockContent>
                </CodeBlock>
              ) : (
                <div className="grid gap-3">
                  <label className="sr-only" htmlFor="file-editor">{open.file}</label>
                  <textarea id="file-editor" value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false} autoComplete="off"
                    className="min-h-[55vh] w-full rounded-lg border bg-muted/20 p-3 font-mono text-[12.5px] leading-relaxed focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" />
                  <div className="flex flex-wrap items-center justify-end gap-3">
                    <span className="mr-auto text-xs text-muted-foreground">JSON and TOML are checked before saving. Saving changes the problem, so qualify it again.</span>
                    <button type="button" onClick={() => { setDraft(null); setError(""); }} className={buttonVariants({ variant: "outline" })}>Cancel</button>
                    <button type="button" onClick={save} disabled={busy || draft === open.content} className={buttonVariants({ variant: "default" })}>{busy ? "Saving…" : "Save"}</button>
                  </div>
                  {error ? <p role="alert" className="rounded-md border border-fail/40 px-3 py-2 text-sm text-fail">{error}</p> : null}
                </div>
              )}
              {open.change ? (
                <div>
                  <h3 className="text-sm font-medium">{open.editable ? "Or ask your agent to change it" : "To change it, ask your agent"}</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">Start your agent in your project folder. Replace the placeholder with what you want changed.</p>
                  <Command className="mt-2" value={open.change} wrap />
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
