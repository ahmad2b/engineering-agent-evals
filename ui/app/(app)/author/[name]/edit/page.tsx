import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Callout } from "@/components/evidence";
import { PageHeader } from "@/components/labels";
import { Textarea } from "@/components/ui/textarea";
import { EDITABLE, editable, lint, ownProblem, readProblemFile } from "@/lib/authoring";
import { actionsEnabled } from "@/lib/trust";
import { cn } from "@/lib/utils";
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton } from "@/components/ui/code-block";

type Props = { params: Promise<{ name: string }>; searchParams: Promise<{ file?: string; saved?: string }> };

export const metadata = { title: "Edit problem file" };

export default async function EditPage({ params, searchParams }: Props) {
  const { name } = await params;
  const { file = "", saved } = await searchParams;
  const p = ownProblem(name);
  const entry = editable(file);
  if (!p || !entry) notFound();
  const content = readProblemFile(p, file) ?? "";
  const checks = saved ? await lint(p) : null;

  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link href="/problems" className="hover:text-foreground hover:underline">Problems</Link><span className="px-1.5">/</span>
        <Link href={`/author/${name}`} className="hover:text-foreground hover:underline">{name}</Link>
      </nav>
      <div className="mt-2">
        <PageHeader title={entry.label} eyebrow={<span className="font-mono text-xs">{file}</span>}>{entry.purpose}</PageHeader>
      </div>

      <nav aria-label="Problem files" className="mt-6 flex flex-wrap gap-1 border-b pb-2 text-sm">
        {EDITABLE.map((e) => (
          <Link key={e.file} href={`/author/${name}/edit?file=${encodeURIComponent(e.file)}`} aria-current={e.file === file ? "page" : undefined}
            className={cn("rounded-md px-2.5 py-1 hover:bg-muted", e.file === file ? "bg-muted font-medium" : "text-muted-foreground")}>{e.label}</Link>
        ))}
      </nav>

      {checks ? (
        <div className={cn("mt-4 rounded-md border px-4 py-3", !checks.ok && "border-fail/40")} role="status">
          <p className="flex items-center gap-2 text-sm font-medium">
            {checks.ok ? <CheckCircle2 className="size-4 text-pass" aria-hidden="true" /> : <CircleAlert className="size-4 text-fail" aria-hidden="true" />}
            Saved. {checks.ok ? "The problem's checks found no errors." : "The problem's checks found errors:"}
          </p>
          {checks.lines.length ? <CodeBlock size="sm" className="mt-2"><CodeBlockActions><CodeBlockCopyButton value={checks.lines.join("\n")} /></CodeBlockActions>
            <CodeBlockContent wrap className="pr-10 text-muted-foreground">{checks.lines.join("\n")}</CodeBlockContent></CodeBlock> : null}
        </div>
      ) : null}

      {actionsEnabled() ? (
        <ActionForm key={`${file}-${saved ?? ""}`} action={`/api/problems/${name}/file`} submit="Save" busyLabel="Saving…" note="JSON and TOML are checked before saving." className="mt-4">
          <input type="hidden" name="file" value={file} />
          <label htmlFor="content" className="sr-only">{entry.label}</label>
          <Textarea id="content" name="content" defaultValue={content} spellCheck={false} autoComplete="off"
            className="field-sizing-fixed min-h-[60vh] font-mono text-xs leading-relaxed md:text-xs" />
        </ActionForm>
      ) : (
        <div className="mt-4 grid gap-3">
          <Callout>This workspace is read-only. Start it with <code className="font-mono">./evals start</code> to edit.</Callout>
          <CodeBlock size="sm"><CodeBlockActions><CodeBlockCopyButton value={content} /></CodeBlockActions>
            <CodeBlockContent lineNumbers className="max-h-[70vh]">{content}</CodeBlockContent></CodeBlock>
        </div>
      )}
    </>
  );
}
