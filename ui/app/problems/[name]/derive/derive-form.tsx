"use client";
// The UI never writes to problems/. It previews exactly what scripts/derive.mjs will write (same code) and hands
// over the command, so the change lands as a reviewable diff in the user's own checkout.
import { useEffect, useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import { parse } from "smol-toml";
import { derivedTaskToml, validate } from "@/lib/derive.mjs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  parent: string;
  parentMeta: Record<string, string>;
  parentToml: string;
  existing: string[];
  requirementIds: string[];
  controls: number;
};

const sh = (s: string) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);

export default function DeriveForm({ parent, parentMeta, parentToml, existing, controls }: Props) {
  const [name, setName] = useState("");
  const [version, setVersion] = useState("");
  const [description, setDescription] = useState("");
  const [changesText, setChangesText] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);

  const dirty = !!(name || version || description || changesText);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const changes = changesText.split("\n").map((s) => s.trim()).filter(Boolean);
  const input = { parent, name: name.trim(), version: version.trim(), changes, description: description.trim() };
  const errors = validate(input, existing);
  const ready = Object.keys(errors).length === 0;

  const diff = useMemo(() => {
    let next: Record<string, unknown> = {};
    try {
      next = parse(derivedTaskToml(parentToml, parentMeta, parent, { ...input, name: input.name || "<name>", version: input.version || "<version>", description: input.description || "<description>" })) as Record<string, unknown>;
    } catch {
      return [];
    }
    const before = parse(parentToml) as Record<string, any>;
    const rows: { key: string; old?: string; now?: string }[] = [];
    for (const section of ["task", "metadata"]) {
      const a = (before[section] ?? {}) as Record<string, unknown>;
      const b = (next[section] ?? {}) as Record<string, unknown>;
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (k === "keywords") continue;
        rows.push({ key: `${section}.${k}`, old: a[k] === undefined ? undefined : String(a[k]), now: b[k] === undefined ? undefined : String(b[k]) });
      }
    }
    return rows;
  }, [parentToml, parent, name, version, description, changesText]);

  const command = [
    "node ui/scripts/derive.mjs",
    sh(parent),
    sh(input.name || "<name>"),
    "--version",
    sh(input.version || "<version>"),
    "--description",
    sh(input.description || "<description>"),
    ...changes.flatMap((c) => ["--change", sh(c)]),
  ].join(" ");

  const show = (k: keyof typeof errors) => (touched[k] ? errors[k] : undefined);
  const blur = (k: string) => () => setTouched((t) => ({ ...t, [k]: true }));

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <form className="space-y-5" onSubmit={(e) => e.preventDefault()} noValidate>
        <Field id="name" label="Problem name" error={show("name")} hint={`Folder under problems/. Must not exist yet.`}>
          <Input id="name" name="name" value={name} onChange={(e) => setName(e.target.value)} onBlur={blur("name")} placeholder={`${parent}-wide…`} autoComplete="off" spellCheck={false} aria-invalid={!!show("name")} className="font-mono" />
        </Field>
        <Field id="version" label="Version label" error={show("version")} hint={`Parent is ${parentMeta.version ?? "unversioned"}. Corrections: corrected-N. New engineering problems: variant-N.`}>
          <Input id="version" name="version" value={version} onChange={(e) => setVersion(e.target.value)} onBlur={blur("version")} placeholder="corrected-2…" autoComplete="off" spellCheck={false} aria-invalid={!!show("version")} className="font-mono" />
        </Field>
        <Field id="description" label="Description" error={show("description")}>
          <Input id="description" name="description" value={description} onChange={(e) => setDescription(e.target.value)} onBlur={blur("description")} placeholder="Same bridge with a 160 mm span and…" autoComplete="off" aria-invalid={!!show("description")} />
        </Field>
        <Field id="changes" label="Changes from parent" error={show("changes")} hint="One per line. Each change should map to an instruction, input, grader or reference edit.">
          <Textarea id="changes" name="changes" value={changesText} onChange={(e) => setChangesText(e.target.value)} onBlur={blur("changes")} rows={5} placeholder={"span increased to 160 mm\nreference solution recomputed…"} autoComplete="off" aria-invalid={!!show("changes")} />
        </Field>
      </form>

      <div className="min-w-0 space-y-6">
        <section aria-labelledby="h-meta">
          <h2 id="h-meta" className="mb-2 text-sm font-medium">task.toml of the new problem</h2>
          <div className="overflow-x-auto rounded-md border font-mono text-xs">
            <table className="w-full">
              <tbody>
                {diff.map((r) => {
                  const state = r.old === r.now ? "same" : r.old === undefined ? "added" : r.now === undefined ? "removed" : "changed";
                  return (
                    <tr key={r.key} className={cn("border-t first:border-t-0 align-top", state === "same" && "text-muted-foreground")}>
                      <td className="w-6 py-1 pl-3 select-none" aria-label={state}>
                        {state === "added" ? <span className="text-pass">+</span> : state === "removed" ? <span className="text-fail">−</span> : state === "changed" ? <span className="text-unmeasured">~</span> : null}
                      </td>
                      <td className="py-1 pr-3 whitespace-nowrap">{r.key}</td>
                      <td className="py-1 pr-3 break-words">
                        {state === "changed" || state === "removed" ? <div className="text-muted-foreground line-through decoration-fail/60">{r.old}</div> : null}
                        {state !== "removed" ? <div className={cn(state !== "same" && "text-foreground")}>{r.now}</div> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            <span className="font-mono">preserved</span> is dropped and <span className="font-mono">known_limits</span> marked inherited: both described the parent&apos;s files and must be re-assessed for the copy.
          </p>
        </section>

        <section aria-labelledby="h-cmd">
          <h2 id="h-cmd" className="mb-2 text-sm font-medium">Create it from the repository root</h2>
          <div className="flex items-start gap-2 rounded-md border bg-muted/40 p-3">
            <code className="min-w-0 flex-1 font-mono text-xs break-all">{command}</code>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!ready}
              onClick={async () => {
                await navigator.clipboard.writeText(command);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              {copied ? "Copied" : "Copy Command"}
            </Button>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground" aria-live="polite">
            {ready ? "Ready. The script re-validates before writing anything." : "Fill in every field to enable the command."}
          </p>
        </section>

        <section aria-labelledby="h-after">
          <h2 id="h-after" className="mb-2 text-sm font-medium">What happens</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>
              <span className="font-mono">problems/{parent}</span> is copied to <span className="font-mono">problems/{input.name || "<name>"}</span>. The parent is not modified.
            </li>
            <li>
              The copy&apos;s {controls} controls have no results: <span className="text-unmeasured">grader unvalidated</span> until you run{" "}
              <code className="font-mono text-xs">python3 scripts/check_controls.py problems/{input.name || "<name>"}</code>.
            </li>
            <li>You make each listed change, and give new or changed requirements in <span className="font-mono">tests/grade.py</span> an origin naming the change.</li>
            <li>Add a control that should fail each changed requirement, then review with <code className="font-mono text-xs">git diff --no-index</code>.</li>
          </ol>
        </section>
      </div>
    </div>
  );
}

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-fail" role="alert">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
