"use client";
// Posts a form to an action route and follows the location it returns. Files keep their folder paths
// (the browser's relative path is sent as the file name). Errors are shown beside the submit button.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export const actionButton = "inline-flex h-8 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50";

export function ActionForm({ action, submit, note, children, className, compact, busyLabel, footerClassName, submitClassName, before, disabled }: {
  action: string; submit: string; note?: string; children?: React.ReactNode; className?: string; compact?: boolean; busyLabel?: string;
  /** Optional overrides for forms that need their own footer (for example a dialog). */
  footerClassName?: string; submitClassName?: string; before?: React.ReactNode; disabled?: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const data = new FormData();
    for (const element of Array.from(event.currentTarget.elements)) {
      if (!(element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement)) continue;
      if (!element.name || element.disabled) continue;
      if (element instanceof HTMLInputElement && element.type === "file") {
        for (const file of Array.from(element.files ?? [])) data.append(element.name, file, file.webkitRelativePath || file.name);
      } else if (element instanceof HTMLInputElement && (element.type === "checkbox" || element.type === "radio")) {
        if (element.checked) data.append(element.name, element.value);
      } else {
        data.append(element.name, element.value);
      }
    }
    try {
      const response = await fetch(action, { method: "POST", body: data });
      const body = await response.json().catch(() => ({ error: `Request failed (${response.status}).` }));
      if (body.location) {
        router.push(body.location);
        router.refresh();
        return;
      }
      setError(body.error ?? `Request failed (${response.status}).`);
    } catch {
      setError("The workspace did not respond. Is ./evals start still running?");
    }
    setBusy(false);
  }
  return (
    <form onSubmit={onSubmit} className={className}>
      {children}
      <div className={footerClassName ?? (compact ? "flex flex-wrap items-center gap-x-3 gap-y-1" : "mt-4 flex flex-wrap items-center gap-3")}>
        {before}
        <button type="submit" className={submitClassName ?? actionButton} disabled={busy || disabled}>{busy ? busyLabel ?? "Starting…" : submit}</button>
        {note ? <span className="text-xs text-muted-foreground">{note}</span> : null}
      </div>
      {error ? <p role="alert" className="mt-3 rounded-md border px-3 py-2 text-sm">{error}</p> : null}
    </form>
  );
}

/** Choose files, or a whole folder (its structure is kept). */
export function WorkPicker({ name, required }: { name: string; required?: boolean }) {
  const [folder, setFolder] = useState(true);
  return (
    <div className="grid gap-2">
      <div role="radiogroup" aria-label="Upload a folder or files" className="flex gap-4 text-sm">
        <label className="flex items-center gap-1.5"><input type="radio" checked={folder} onChange={() => setFolder(true)} /> A folder</label>
        <label className="flex items-center gap-1.5"><input type="radio" checked={!folder} onChange={() => setFolder(false)} /> Files</label>
      </div>
      {/* key forces a fresh input when switching, because webkitdirectory cannot be toggled on an existing input */}
      <input key={folder ? "folder" : "files"} type="file" name={name} multiple required={required}
        className="text-sm file:mr-3 file:rounded-md file:border file:bg-background file:px-3 file:py-1 file:text-sm"
        {...(folder ? { webkitdirectory: "", directory: "" } : {})} />
    </div>
  );
}

/** Refreshes the page while a job runs, so its state and log stay current without a manual reload. */
export function AutoRefresh({ active, every = 2000 }: { active: boolean; every?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => router.refresh(), every);
    return () => window.clearInterval(timer);
  }, [active, every, router]);
  return null;
}

/** One collection entry's output for a version: not delivered, uploaded, or one of the problem's example cases. */
export function EntrySource({ entry, examples, title }: { entry: string; examples: { name: string; label: string }[]; title?: string }) {
  const [choice, setChoice] = useState("none");
  return (
    <div className="grid gap-2 border-t py-3 first:border-t-0">
      <label className="grid gap-1 text-sm sm:grid-cols-[minmax(10rem,1fr)_minmax(0,2fr)] sm:items-center sm:gap-3">
        {title ? <span className="min-w-0"><span className="block font-medium">{title}</span><span className="block truncate font-mono text-xs text-muted-foreground">{entry}</span></span>
          : <span className="font-mono text-xs break-all">{entry}</span>}
        <select name={`source:${entry}`} value={choice} onChange={(e) => setChoice(e.target.value)}
          className="min-w-0 rounded-md border bg-background px-2 py-1.5 text-sm">
          <option value="none">Skip (recorded as not delivered)</option>
          <option value="upload">Upload the files</option>
          {examples.length ? <optgroup label="Example work">
            {examples.map((x) => <option key={x.name} value={`example:${x.name}`}>{x.label}</option>)}
          </optgroup> : null}
        </select>
      </label>
      {choice === "upload" ? <div className="sm:pl-[calc(33%+0.75rem)]"><WorkPicker name={`files:${entry}`} required /></div> : null}
    </div>
  );
}

/** A native select that submits its GET form on change (with a submit button kept for no-JS and keyboard users). */
export function AutoSubmitSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
