"use client";
// Two capabilities, kept apart because only one is automated:
//  1. Planning engineering changes: shows every line in the problem that states a parameter's value. Nothing edits
//     those lines; the plan becomes the recorded change list and a checklist.
//  2. Recording the version: scripts/derive.mjs copies the parent and writes parent/version/changes. The preview uses
//     the same code, so it is exactly what the script writes. The UI itself never writes to problems/.
import { useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, Copy } from "lucide-react";
import { parse } from "smol-toml";
import { derivedTaskToml, validate } from "@/lib/derive.mjs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Mention = { file: string; line: number; text: string };
type TracedParam = { label: string; value: number; unit?: string; source: string; group?: string; mentions: Mention[] };
type Props = { parent: string; parentMeta: Record<string, string>; parentToml: string; existing: string[]; controls: number; params: TracedParam[] };

const sh = (s: string) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);
const fmt = (v: number) => new Intl.NumberFormat("en-US", { maximumSignificantDigits: 8 }).format(v);

export default function DeriveForm({ parent, parentMeta, parentToml, existing, controls, params }: Props) {
  const [planned, setPlanned] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [version, setVersion] = useState("");
  const [description, setDescription] = useState("");
  const [otherText, setOtherText] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);

  const changedParams = params.filter((x) => {
    const v = planned[x.label];
    return v !== undefined && v.trim() !== "" && Number.isFinite(Number(v)) && Number(v) !== x.value;
  });
  const paramChanges = changedParams.map((x) => `${x.label}: ${fmt(x.value)} → ${fmt(Number(planned[x.label]))}${x.unit ? ` ${x.unit}` : ""}`);
  const changes = [...paramChanges, ...otherText.split("\n").map((s) => s.trim()).filter(Boolean)];
  const input = { parent, name: name.trim(), version: version.trim(), changes, description: description.trim() };
  const errors = validate(input, existing);
  const ready = Object.keys(errors).length === 0;
  const mentions = changedParams.flatMap((x) => x.mentions);
  const files = [...new Set(mentions.map((m) => m.file))];
  const newName = input.name || "<name>";

  const dirty = !!(name || version || description || otherText || changedParams.length);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const changesKey = changes.join("\n");
  const diff = useMemo(() => {
    let next: Record<string, unknown> = {};
    try {
      next = parse(
        derivedTaskToml(parentToml, parentMeta, parent, {
          name: input.name || "<name>",
          version: input.version || "<version>",
          description: input.description || "<description>",
          changes: changes.length ? changes : ["<change>"],
        }),
      ) as Record<string, unknown>;
    } catch {
      return [];
    }
    const before = parse(parentToml) as Record<string, Record<string, unknown>>;
    const rows: { key: string; old?: string; now?: string }[] = [];
    for (const section of ["task", "metadata"]) {
      const a = before[section] ?? {};
      const b = (next[section] ?? {}) as Record<string, unknown>;
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (k === "keywords") continue;
        rows.push({ key: `${section}.${k}`, old: a[k] === undefined ? undefined : String(a[k]), now: b[k] === undefined ? undefined : String(b[k]) });
      }
    }
    return rows;
    // eslint-disable-next-line
  }, [parentToml, parent, name, version, description, changesKey]);

  const command = [
    "node ui/scripts/derive.mjs", sh(parent), sh(newName),
    "--version", sh(input.version || "<version>"),
    "--description", sh(input.description || "<description>"),
    ...changes.flatMap((c) => ["--change", sh(c)]),
  ].join(" ");

  const show = (k: keyof typeof errors) => (touched[k] ? errors[k] : undefined);
  const blur = (k: string) => () => setTouched((t) => ({ ...t, [k]: true }));

  return (
    <div className="mt-8 space-y-10">
      <section aria-labelledby="h-eng">
        <div className="flex flex-wrap items-baseline gap-x-3 border-b pb-2">
          <h2 id="h-eng" className="text-base font-semibold tracking-tight">1. Plan the Engineering Changes</h2>
          <span className="text-sm text-muted-foreground">Optional. Enter a new value to see where the current value appears. Advisory, not a dependency analysis.</span>
        </div>
        {params.length ? (
          <div className="mt-3 overflow-x-auto rounded-md border">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="w-56 px-3 py-2 font-medium">Parameter</th>
                  <th className="w-36 px-3 py-2 text-right font-medium whitespace-nowrap">Current</th>
                  <th className="w-40 px-3 py-2 font-medium whitespace-nowrap">New value</th>
                  <th className="px-3 py-2 font-medium">Mentions of the current value</th>
                </tr>
              </thead>
              <tbody>
                {params.map((x) => {
                  const changed = changedParams.includes(x);
                  const id = `p-${x.label.replace(/\W+/g, "-")}`;
                  const byFile = [...new Set(x.mentions.map((m) => m.file))];
                  return (
                    <tr key={x.label} className={cn("border-t align-top", changed && "bg-lineage/5")}>
                      <td className={cn("px-3 py-2", changed && "border-l-2 border-l-lineage")}>
                        <label htmlFor={id}>{x.label}</label>
                        <div className="text-xs text-muted-foreground">{x.group}</div>
                      </td>
                      <td className="px-3 py-2 text-right font-mono whitespace-nowrap tabular-nums">
                        {fmt(x.value)}{x.unit ? <span className="text-muted-foreground"> {x.unit}</span> : null}
                      </td>
                      <td className="px-3 py-2">
                        <Input id={id} name={id} inputMode="decimal" autoComplete="off" spellCheck={false} placeholder={`${fmt(x.value)}…`}
                          value={planned[x.label] ?? ""} onChange={(e) => setPlanned((pl) => ({ ...pl, [x.label]: e.target.value }))}
                          aria-invalid={!!planned[x.label] && !Number.isFinite(Number(planned[x.label]))} className="h-7 font-mono text-xs" />
                      </td>
                      <td className="px-3 py-2">
                        {x.mentions.length ? (
                          <details className="group">
                            <summary className="flex cursor-pointer list-none items-center gap-1 text-xs text-muted-foreground select-none hover:text-foreground">
                              <ChevronRight className="size-3 transition-transform group-open:rotate-90" aria-hidden="true" />
                              {x.mentions.length} line{x.mentions.length === 1 ? "" : "s"} in {byFile.length} file{byFile.length === 1 ? "" : "s"}
                            </summary>
                            <ul className="mt-1.5 max-w-[60ch] space-y-0.5 font-mono text-[11.5px]">
                              {x.mentions.map((m, i) => (
                                <li key={i} className="flex min-w-0 gap-2">
                                  <span className="shrink-0 text-muted-foreground">{m.file}:{m.line}</span>
                                  <span className="truncate" title={m.text}>{m.text}</span>
                                </li>
                              ))}
                            </ul>
                          </details>
                        ) : (
                          <span className="text-xs text-muted-foreground">no literal match</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">There is no parameter view for this problem family yet. Describe the changes in step 2.</p>
        )}
        {changedParams.length ? (
          <div className="mt-3 rounded-md border border-unmeasured/40 bg-unmeasured-bg/50 px-4 py-3 text-sm" aria-live="polite">
            <p className="font-medium">
              {changedParams.length} value{changedParams.length === 1 ? "" : "s"} planned. The current value{changedParams.length === 1 ? " appears" : "s appear"} on {mentions.length} line{mentions.length === 1 ? "" : "s"} in {files.length} file{files.length === 1 ? "" : "s"}.
            </p>
            <p className="mt-1 text-muted-foreground">
              This is a text search for the number, not a dependency analysis. Some lines will be unrelated, and dependent values (references,
              baseline metrics, scores, geometry in solution files, expressions such as 48·E·I/L³) will not appear at all. Review the whole problem,
              re-derive the reference solution and rebuild the controls before trusting the new version.
            </p>
          </div>
        ) : null}
      </section>

      <section aria-labelledby="h-rec" className="grid gap-8 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
        <div>
          <div className="mb-4 border-b pb-2"><h2 id="h-rec" className="text-base font-semibold tracking-tight">2. Record the Version</h2></div>
          <form className="space-y-5" onSubmit={(e) => e.preventDefault()} noValidate>
            <Field id="name" label="Problem name" error={show("name")} hint="Folder under problems/. Must not exist yet.">
              <Input id="name" name="name" value={name} onChange={(e) => setName(e.target.value)} onBlur={blur("name")} placeholder={`${parent}-wide…`} autoComplete="off" spellCheck={false} aria-invalid={!!show("name")} className="font-mono" />
            </Field>
            <Field id="version" label="Version label" error={show("version")} hint={`Parent is ${parentMeta.version ?? "unversioned"}. Corrections: corrected-N. New engineering problems: variant-N.`}>
              <Input id="version" name="version" value={version} onChange={(e) => setVersion(e.target.value)} onBlur={blur("version")} placeholder="variant-1…" autoComplete="off" spellCheck={false} aria-invalid={!!show("version")} className="font-mono" />
            </Field>
            <Field id="description" label="Description" error={show("description")}>
              <Input id="description" name="description" value={description} onChange={(e) => setDescription(e.target.value)} onBlur={blur("description")} placeholder="Same bridge under a 150 N load…" autoComplete="off" aria-invalid={!!show("description")} />
            </Field>
            <div className="space-y-1.5">
              <Label htmlFor="changes">Changes from parent</Label>
              {paramChanges.length ? (
                <ol className="space-y-0.5 rounded-md border bg-muted/40 px-3 py-2 font-mono text-xs">
                  {paramChanges.map((c, i) => <li key={i}>{i + 1}) {c}</li>)}
                </ol>
              ) : null}
              <Textarea id="changes" name="changes" value={otherText} onChange={(e) => setOtherText(e.target.value)} onBlur={blur("changes")} rows={4} placeholder={paramChanges.length ? "Any other changes, one per line…" : "One change per line…"} autoComplete="off" aria-invalid={!!show("changes")} />
              {show("changes") ? <p className="text-xs text-fail" role="alert">{errors.changes}</p> : <p className="text-xs text-muted-foreground">Parameter changes from step 1 are listed first.</p>}
            </div>
          </form>
        </div>

        <div className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="hatch rounded-sm border border-dashed border-unmeasured px-1.5 text-xs font-medium text-unmeasured">draft · not validated</span>
            <span className="text-muted-foreground">How <span className="font-mono">problems/{newName}</span> starts out until its controls pass.</span>
          </div>
          <section aria-labelledby="h-meta">
            <h3 id="h-meta" className="mb-2 text-sm font-medium">task.toml of the new problem</h3>
            <div className="overflow-x-auto rounded-md border font-mono text-xs">
              <table className="w-full">
                <tbody>
                  {diff.map((r) => {
                    const state = r.old === r.now ? "same" : r.old === undefined ? "added" : r.now === undefined ? "removed" : "changed";
                    return (
                      <tr key={r.key} className={cn("border-t align-top first:border-t-0", state === "same" && "text-muted-foreground")}>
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
          </section>
          <section aria-labelledby="h-cmd">
            <h3 id="h-cmd" className="mb-2 text-sm font-medium">Create it from the repository root</h3>
            <div className="flex items-start gap-2 rounded-md border bg-muted/40 p-3">
              <code className="min-w-0 flex-1 font-mono text-xs break-all">{command}</code>
              <Button type="button" variant="outline" size="sm" disabled={!ready}
                onClick={async () => { await navigator.clipboard.writeText(command); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                {copied ? "Copied" : "Copy Command"}
              </Button>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground" aria-live="polite">
              {ready ? "Ready. The script re-validates before writing anything." : "Fill in every field in step 2 to enable the command."}
            </p>
          </section>
          <section aria-labelledby="h-after">
            <h3 id="h-after" className="mb-2 text-sm font-medium">Then, by hand</h3>
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              {changedParams.length ? (
                <li>Change the values in <span className="font-mono">problems/{newName}</span>. Start from the {mentions.length} lines found ({files.join(", ")}), then look for dependent values the search cannot find.</li>
              ) : (
                <li>Make each listed change in <span className="font-mono">problems/{newName}</span>: instruction, inputs, grader, reference solution.</li>
              )}
              <li>Re-derive the reference solution in <span className="font-mono">solution/</span> and any reference values the grader holds.</li>
              <li>Give new or changed requirements in <span className="font-mono">tests/requirements.json</span> an origin naming the change, then check it with <code className="font-mono text-xs">python3 scripts/check_result.py problems/{newName}/tests/requirements.json</code>.</li>
              <li>Rebuild the {controls} control deliverables where they depend on changed values, then run <code className="font-mono text-xs">python3 scripts/check_controls.py problems/{newName}</code>.</li>
            </ol>
          </section>
        </div>
      </section>
    </div>
  );
}

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? <p className="text-xs text-fail" role="alert">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
