"use client";

import { useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * New collection, in a dialog: a name and the problems it holds. Uses the native <dialog> (focus trap, Esc to close,
 * inert background) so no extra dependency is needed. Submits to /api/collections and opens the new collection.
 */
export function NewCollectionDialog({ problems, folder }: {
  problems: { key: string; title: string; yours: boolean }[];
  folder: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [name, setName] = useState("");
  const toggle = (key: string) => setPicked((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  const all = picked.size === problems.length;

  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className={buttonVariants({ variant: "default" })}>
        <Plus aria-hidden="true" /> New collection
      </button>
      <dialog
        ref={ref}
        aria-labelledby="new-collection-title"
        onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
        className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-xl border bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/50"
      >
        <div className="flex items-start justify-between gap-4 border-b px-6 pt-5 pb-4">
          <div>
            <h2 id="new-collection-title" className="text-lg font-semibold tracking-tight">New collection</h2>
            <p className="mt-1 text-sm text-muted-foreground">The problems every version of your agent is run on.</p>
          </div>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Close"
            className="-mr-2 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            <X className="size-4" />
          </button>
        </div>

        <ActionForm action="/api/collections" submit="Create collection" busyLabel="Creating…" disabled={!name.trim() || !picked.size}
          footerClassName="-mx-6 mt-6 flex flex-col-reverse gap-3 border-t px-6 pt-4 sm:flex-row sm:items-center"
          submitClassName={cn(buttonVariants({ variant: "default" }), "h-10 px-5 sm:order-last")}
          before={<>
            <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground" title={folder}>Saved in {folder}</span>
            <button type="button" onClick={() => ref.current?.close()} className={cn(buttonVariants({ variant: "outline" }), "h-10 px-4")}>Cancel</button>
          </>}
          className="px-6 pt-5 pb-5">
          <label className="grid gap-1.5 text-sm font-medium">
            Name
            <input name="name" required maxLength={80} placeholder="Design agent regression suite" autoFocus value={name} onChange={(e) => setName(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 text-sm font-normal focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" />
          </label>

          <fieldset className="mt-5">
            <div className="flex items-baseline justify-between">
              <legend className="text-sm font-medium">Problems <span className="font-normal text-muted-foreground">· {picked.size} selected</span></legend>
              <button type="button" onClick={() => setPicked(all ? new Set() : new Set(problems.map((p) => p.key)))}
                className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                {all ? "Clear" : "Select all"}
              </button>
            </div>
            <div className="mt-2 max-h-[45vh] overflow-y-auto rounded-lg border">
              {problems.map((p) => (
                <label key={p.key} className={cn("flex cursor-pointer items-center gap-3 border-b px-3 py-2.5 text-sm last:border-b-0 hover:bg-muted/40",
                  picked.has(p.key) && "bg-muted/40")}>
                  <input type="checkbox" name="problem" value={p.key} checked={picked.has(p.key)} onChange={() => toggle(p.key)}
                    className="size-4 accent-foreground" />
                  <span className="min-w-0 flex-1">{p.title}</span>
                  {p.yours ? <span className="rounded-sm border border-foreground/30 px-1.5 text-xs">Yours</span> : null}
                </label>
              ))}
            </div>
          </fieldset>
        </ActionForm>
      </dialog>
    </>
  );
}
