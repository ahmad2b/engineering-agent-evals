import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";
import { ArrowDown } from "lucide-react";
import { PageHeader } from "@/components/labels";
import { OpenTarget } from "@/components/open-target";
import { fileRef, ROOT } from "@/lib/sources";
import { fileHref } from "@/lib/summary";

export const metadata = { title: "Findings" };

/**
 * Research findings, rendered from FINDINGS.md (the single source): what the experiments showed about evaluating
 * engineering AI, including where methods and existing benchmarks failed. Each finding carries its evidence kind and
 * a link to the log entry it comes from; the log follows, one collapsible entry per experiment.
 */

const slug = (h: string) => h.trim().toLowerCase().replace(/[`*_[\]()]/g, "").replace(/[^\w\- ]/g, "").replace(/ /g, "-");

/** The public repository, for evidence the local file viewer does not serve. Override with EVALS_REPO_URL. */
// Evidence that docs/licensing.md marks as needing review before it is shared: shown, but not linked out.
const REVIEW = ["runs/", "submissions/", "experiments/01", "experiments/02", "experiments/03", "experiments/framework-harbor"];
const REPO = (process.env.EVALS_REPO_URL || "https://github.com/ahmad2b/engineering-agent-evals").replace(/\/$/, "");

/**
 * Repository-relative links: files the workspace's file viewer already serves open there; everything else (experiment
 * records, folders) opens the same path in the public repository, so evidence stays reachable without widening local
 * file access. Paths that do not exist become plain text.
 */
function html(md: string) {
  return (marked.parse(md, { async: false }) as string).replace(/<a href="([^"]+)">([\s\S]*?)<\/a>/g, (whole, href: string, text: string) => {
    if (/^(https?:|#|mailto:)/.test(href)) return whole;
    const [rel, anchor] = href.split("#");
    const file = path.join(ROOT, rel!);
    if (!fs.existsSync(file)) return text;
    const isFile = fs.statSync(file).isFile();
    const ref = isFile ? fileRef(file) : null;
    if (ref) return `<a href="${fileHref(ref)}">${text}</a>`;
    if (REVIEW.some((prefix) => rel!.startsWith(prefix))) return `<span title="Kept in the repository; needs privacy or licensing review before sharing (docs/licensing.md)">${text}</span>`;
    const remote = `${REPO}/${isFile ? "blob" : "tree"}/main/${rel!.replace(/\/$/, "")}${anchor ? `#${anchor}` : ""}`;
    return `<a href="${remote}" target="_blank" rel="noopener noreferrer">${text}</a>`;
  });
}

function sections(md: string) {
  const parts = md.split(/^## /m).slice(1);
  return new Map(parts.map((p) => { const nl = p.indexOf("\n"); return [p.slice(0, nl).trim(), p.slice(nl + 1)] as const; }));
}

type Finding = { n: number; claim: string; body: string; kinds: string[]; log?: string };

function findings(text: string): Finding[] {
  const items = text.split(/^(?=\d+\. \*\*)/m).filter((s) => /^\d+\. \*\*/.test(s));
  return items.map((item) => {
    const m = /^(\d+)\. \*\*(.+?)\*\*\s*([\s\S]*)$/.exec(item.trim())!;
    let body = m[3]!.split("\n").map((l) => l.replace(/^ {3}/, "")).join("\n");
    const ev = /^_Evidence: (.+?) · \[log entry\]\(#([^)]+)\)_\s*$/m.exec(body);
    if (ev) body = body.replace(ev[0], "");
    return { n: Number(m[1]), claim: m[2]!, body: body.trim(), kinds: ev ? ev[1]!.split(/;\s*/) : [], log: ev?.[2] };
  });
}

function logEntries(text: string) {
  return text.split(/^### /m).slice(1).map((e) => {
    const nl = e.indexOf("\n");
    const title = e.slice(0, nl).trim();
    return { title, id: slug(title), body: e.slice(nl + 1).trim() };
  });
}

export default function FindingsPage() {
  const source = path.join(ROOT, "FINDINGS.md");
  const md = fs.existsSync(source) ? fs.readFileSync(source, "utf8") : "";
  const s = sections(md);
  const list = findings(s.get("What the evidence shows") ?? "");
  const log = logEntries(s.get("Log") ?? "");
  const kinds = s.get("Kinds of evidence") ?? "";
  const ref = fs.existsSync(source) ? fileRef(source) : null;

  return <>
    <OpenTarget />
    <PageHeader title="Findings">
      What the experiments showed about evaluating engineering AI, including where our methods and existing benchmarks fell
      short. Observed means run or read; predicted means calculated, not run.
    </PageHeader>

    {list.length ? (
      <ol className="mt-8 grid max-w-4xl gap-4">
        {list.map((f) => (
          <li key={f.n} className="rounded-lg border p-5">
            <div className="flex items-start gap-4">
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border font-mono text-xs text-muted-foreground">{f.n}</span>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold text-pretty">{f.claim}</h2>
                <div className="prose-eval mt-1 text-muted-foreground" dangerouslySetInnerHTML={{ __html: html(f.body) }} />
                {f.kinds.length || f.log ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {f.kinds.map((k) => <span key={k} className="rounded-md border bg-muted/50 px-2 py-0.5 text-xs">{k}</span>)}
                    {f.log ? <a href={`#${f.log}`} className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                      Evidence in the log <ArrowDown className="size-3" aria-hidden="true" /></a> : null}
                  </div>
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ol>
    ) : <p className="mt-8 text-sm text-muted-foreground">No findings found in FINDINGS.md.</p>}

    {kinds ? (
      <details className="group mt-10 max-w-4xl rounded-lg border">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium hover:bg-muted/40">Kinds of evidence</summary>
        <div className="prose-eval border-t px-4 py-3" dangerouslySetInnerHTML={{ __html: html(kinds) }} />
      </details>
    ) : null}

    {log.length ? (
      <section aria-labelledby="log" className="mt-12 max-w-4xl">
        <h2 id="log" className="text-base font-semibold">Log</h2>
        <p className="mt-1 text-sm text-muted-foreground">Each experiment, newest first, with its results and where the records are.</p>
        <div className="mt-4 divide-y rounded-lg border">
          {log.map((e) => (
            <details key={e.id} id={e.id} className="group scroll-mt-20 target:bg-muted/30">
              <summary className="cursor-pointer px-4 py-3 text-sm font-medium hover:bg-muted/40">{e.title}</summary>
              <div className="prose-eval border-t px-4 py-3" dangerouslySetInnerHTML={{ __html: html(e.body) }} />
            </details>
          ))}
        </div>
      </section>
    ) : null}

    {ref ? <p className="mt-6 text-xs text-muted-foreground">Source: <a href={fileHref(ref)} className="underline underline-offset-4 hover:text-foreground">FINDINGS.md</a></p> : null}
  </>;
}
