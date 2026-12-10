import { Loader2 } from "lucide-react";
import { AutoRefresh } from "@/components/action-form";
import { ImageCompare } from "@/components/image-compare";
import { rawHref } from "@/lib/summary";
import type { Rendered, ViewSpec } from "@/lib/views";

type Views = (Rendered & { spec: ViewSpec }) | null;

function Pending({ what }: { what: string }) {
  return (
    <p className="flex items-center gap-2 rounded-lg border px-4 py-3 text-sm text-muted-foreground">
      <AutoRefresh active />
      <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Rendering {what} in Blender. This page updates by itself, usually within a minute.
    </p>
  );
}

function Failed({ error }: { error?: string }) {
  return <p className="rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">The pictures could not be rendered.{error ? <span className="mt-1 block font-mono text-xs whitespace-pre-wrap">{error}</span> : null}</p>;
}

/** The problem's input, as the solver receives it. */
export function InputViews({ views }: { views: Views }) {
  if (!views || views.state === "missing") return null;
  if (views.state === "rendering") return <Pending what="the starting file" />;
  if (views.state === "failed") return <Failed error={views.error} />;
  return (
    <figure>
      <div className="grid gap-3 sm:grid-cols-2">
        {views.images.map((v) => (
          <div key={v.id} className="overflow-hidden rounded-lg border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={rawHref(v.ref)} alt={`${views.spec.file}, ${v.label}`} className="block h-auto w-full" />
            <p className="border-t bg-background px-3 py-1.5 text-xs text-muted-foreground">{v.label} · {views.spec.file}, as given</p>
          </div>
        ))}
      </div>
      {views.spec.caption ? <figcaption className="mt-2 text-xs text-muted-foreground">{views.spec.caption}</figcaption> : null}
    </figure>
  );
}

/** The submitted file against the problem's input, from the same cameras: drag to compare. */
export function WorkViews({ input, work }: { input: Views; work: Views }) {
  if (!work || work.state === "missing") return null;
  return (
    <section className="mt-12">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold tracking-tight">The work, rendered</h2>
        <span className="text-xs text-muted-foreground">Drag across each picture to compare the starting file with the submitted one.</span>
      </div>
      {work.state === "rendering" || input?.state === "rendering" ? <Pending what="the submitted file" />
        : work.state === "failed" ? <Failed error={work.error} />
        : (
          <div className="grid gap-4 lg:grid-cols-2">
            {work.images.map((v) => {
              const before = input?.state === "ready" ? input.images.find((x) => x.id === v.id) : undefined;
              return (
                <figure key={v.id}>
                  {before ? <ImageCompare before={rawHref(before.ref)} after={rawHref(v.ref)} beforeLabel="Given" afterLabel="Submitted" alt={`${work.spec.file}, ${v.label}`} />
                    // eslint-disable-next-line @next/next/no-img-element
                    : <img src={rawHref(v.ref)} alt={`${work.spec.file}, ${v.label}`} className="block h-auto w-full rounded-lg border" />}
                  <figcaption className="mt-1.5 text-xs text-muted-foreground">{v.label}</figcaption>
                </figure>
              );
            })}
          </div>
        )}
      {work.spec.caption ? <p className="mt-2 text-xs text-muted-foreground">{work.spec.caption}</p> : null}
    </section>
  );
}
