"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Two renders from the same camera, one over the other: drag the handle (or use the arrow keys) to wipe between them.
 * Only meaningful when both images share the camera, which the problem's render script guarantees.
 */
export function ImageCompare({ before, after, beforeLabel, afterLabel, alt }: {
  before: string; after: string; beforeLabel: string; afterLabel: string; alt: string;
}) {
  const [at, setAt] = useState(50);
  return (
    <div className="relative overflow-hidden rounded-lg border bg-muted select-none">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={after} alt={`${alt}: ${afterLabel}`} className="block h-auto w-full" draggable={false} />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={before} alt={`${alt}: ${beforeLabel}`} className="block h-auto w-full" draggable={false} />
      </div>
      <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-background shadow-[0_0_0_1px_rgba(0,0,0,0.25)]" style={{ left: `${at}%` }}>
        <span className="absolute top-1/2 left-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border bg-background text-xs shadow">⇆</span>
      </div>
      <Label className="left-3">{beforeLabel}</Label>
      <Label className="right-3">{afterLabel}</Label>
      <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))}
        aria-label={`Wipe between ${beforeLabel} and ${afterLabel}`}
        className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" />
    </div>
  );
}

function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("pointer-events-none absolute top-3 rounded-md bg-background/90 px-2 py-0.5 text-xs font-medium shadow-sm", className)}>{children}</span>;
}
