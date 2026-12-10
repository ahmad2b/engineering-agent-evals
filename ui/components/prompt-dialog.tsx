"use client";

import { useRef } from "react";
import { X } from "lucide-react";
import { Command } from "@/components/command";
import { buttonVariants } from "@/components/ui/button";

type Prompt = { title: string; where: string; prompt: string };

/** A button that opens the prompts to paste into your agent, so work starts in the agent, not in the browser. */
export function PromptDialog({ trigger, title, description, prompts, variant = "default", icon }: {
  trigger: string; title: string; description?: string; prompts: Prompt[]; variant?: "default" | "outline"; icon?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className={buttonVariants({ variant })}>
        {icon}{trigger}
      </button>
      <dialog ref={ref} aria-label={title} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
        className="m-auto max-h-[90vh] w-[min(42rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/50">
        <div className="flex items-start justify-between gap-4 border-b px-6 pt-5 pb-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
            {description ? <p className="mt-1 text-sm text-pretty text-muted-foreground">{description}</p> : null}
          </div>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Close"
            className="-mr-2 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            <X className="size-4" />
          </button>
        </div>
        <ol className="grid gap-5 px-6 pt-5 pb-6">
          {prompts.map((p, i) => (
            <li key={p.title}>
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs text-muted-foreground">{i + 1}</span>
                <span className="text-sm font-medium">{p.title}</span>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{p.where}</p>
              <Command className="mt-2" value={p.prompt} wrap />
            </li>
          ))}
        </ol>
      </dialog>
    </>
  );
}
