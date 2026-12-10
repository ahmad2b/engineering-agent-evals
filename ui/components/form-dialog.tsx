"use client";

import { useRef } from "react";
import { X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

/**
 * A button that opens a native <dialog> holding a form (focus trap, Esc to close, inert background).
 * The form itself is passed as children, so server-rendered forms can live inside it.
 */
export function FormDialog({ trigger, title, description, children, icon, variant = "default" }: {
  trigger: string; title: string; description?: string; children: React.ReactNode; icon?: React.ReactNode;
  variant?: "default" | "outline";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className={buttonVariants({ variant })}>{icon}{trigger}</button>
      <dialog
        ref={ref}
        aria-label={title}
        onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
        className="m-auto max-h-[90vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/50"
      >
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
        <div className="px-6 pt-5 pb-5">{children}</div>
      </dialog>
    </>
  );
}
