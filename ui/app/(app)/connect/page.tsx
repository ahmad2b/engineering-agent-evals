import path from "node:path";
import Link from "next/link";
import { ChevronRight, FolderOpen, Info } from "lucide-react";
import { AgentMark } from "@/components/agent-mark";
import { PageHeader } from "@/components/labels";
import { CodeBlock, CodeBlockContent, CodeBlockCopyButton } from "@/components/ui/code-block";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ReadOnlyNote } from "@/components/workspace-actions";
import { agentPrompts, connectInfo } from "@/lib/connect";
import { PROJECT, ROOT } from "@/lib/sources";
import { actionsEnabled } from "@/lib/trust";

export const metadata = { title: "Connect an agent" };

type Agent = "codex" | "claude" | "other";

/** One block, a tab per agent: the agent's mark and name, its command with Copy, and an optional note below. */
function AgentTabs({ items }: { items: { value: Agent; label: string; note?: React.ReactNode; command: string }[] }) {
  return (
    <CodeBlock>
      <Tabs defaultValue={items[0]!.value} className="gap-0">
        <div className="flex items-center border-b px-2">
          <TabsList variant="line" aria-label="Your agent" className="h-11 gap-1">
            {items.map((a) => (
              <TabsTrigger key={a.value} value={a.value} className="h-full px-3 text-sm">
                <AgentMark agent={a.value} />{a.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {items.map((a) => (
          <TabsContent key={a.value} value={a.value}>
            <div className="relative">
              <div className="absolute top-2 right-2 z-10"><CodeBlockCopyButton value={a.command} /></div>
              <CodeBlockContent className="bg-muted/30 py-4 pr-14 text-[13px]">{a.command}</CodeBlockContent>
            </div>
            {a.note ? <div className="flex items-start gap-2 border-t px-3 py-2.5 text-xs text-muted-foreground">
              <Info className="mt-px size-3.5 shrink-0" aria-hidden="true" /><div className="min-w-0">{a.note}</div></div> : null}
          </TabsContent>
        ))}
      </Tabs>
    </CodeBlock>
  );
}

/** A prompt to copy into the agent, with where to start the agent for it. */
function PromptCard({ title, where, prompt }: { title: string; where: string; prompt: string }) {
  return (
    <CodeBlock>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b px-3 py-2.5">
        <span className="text-sm font-medium text-foreground">{title}</span>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><FolderOpen className="size-3.5" aria-hidden="true" />{where}</span>
      </div>
      <div className="relative">
        <div className="absolute top-2 right-2 z-10"><CodeBlockCopyButton value={prompt} /></div>
        <CodeBlockContent wrap className="bg-muted/30 py-3.5 pr-14 text-[13px]">{prompt}</CodeBlockContent>
      </div>
    </CodeBlock>
  );
}

/** A numbered step on a vertical guide line. */
function Step({ n, title, intro, last, children }: { n: number; title: string; intro: React.ReactNode; last?: boolean; children: React.ReactNode }) {
  return (
    <li className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-x-5">
      {!last ? <span aria-hidden="true" className="absolute top-9 bottom-0 left-4 w-px -translate-x-1/2 bg-border" /> : null}
      <span className="relative grid size-8 place-items-center rounded-full border bg-background font-mono text-sm font-medium">{n}</span>
      <div className={last ? "" : "pb-14"}>
        <h2 className="pt-1 text-lg font-semibold tracking-tight">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{intro}</p>
        <div className="mt-4">{children}</div>
      </div>
    </li>
  );
}

const TOOL_GROUPS: { title: string; body: string; tools: string[] }[] = [
  { title: "Solve", body: "Find a problem, read its task and inputs, hand back the work. Never sees the evaluator.",
    tools: ["list_problems", "get_problem", "submit_work"] },
  { title: "Results", body: "Progress, verdicts with evidence, or two evaluations side by side. Only when you ask.",
    tools: ["get_status", "get_result", "compare"] },
  { title: "Author", body: "Write, check and qualify your own problems, following the guide.",
    tools: ["get_authoring_guide", "create_problem", "validate_problem", "qualify_problem", "problem_status"] },
];

export default function ConnectPage() {
  if (!actionsEnabled() || !PROJECT) return <><PageHeader title="Connect an agent" /><div className="mt-6"><ReadOnlyNote /></div></>;
  const { url, tokenFile, commands } = connectInfo();
  const prompts = agentPrompts(PROJECT);
  const skill = path.join(ROOT, "skills", "engineering-eval-problem");
  const code = (s: string) => <code className="font-mono break-all text-foreground/80">{s}</code>;

  return <>
    <PageHeader title="Connect an agent">
      Connect your agent once. Then ask it to solve problems, write your own, or show results.
    </PageHeader>

    <ol className="mt-10 max-w-4xl">
      <Step n={1} title="Connect it once" intro="Pick your agent and run this in the shell you start it from.">
        <AgentTabs items={[
          { value: "codex", label: "Codex", command: commands.codex, note: <>Works for the Codex app and the CLI: the token is written into {code("~/.codex/config.toml")}. Restart the app or start a new session afterwards.</> },
          { value: "claude", label: "Claude Code", command: commands.claude },
          { value: "other", label: "Other MCP client", command: commands.other,
            note: <>Streamable HTTP at {code(url)}, with the token from {code(tokenFile)} as a bearer header. File and key names vary by client.</> },
        ]} />
        <p className="mt-3 text-xs text-muted-foreground">If <code className="font-mono">./evals start</code> reports a different port later, run this again.</p>
      </Step>

      <Step n={2} title="Ask it" intro="Copy a prompt into your agent. Each says where to start it." last>
        <div className="grid gap-4">
          {prompts.map((p) => <PromptCard key={p.key} title={p.title} where={p.where} prompt={p.prompt} />)}
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Results also appear under <Link href="/evaluate" className="underline underline-offset-4 hover:text-foreground">Evaluations</Link>.
          Prefer to write a problem yourself? <Link href="/problems/new" className="underline underline-offset-4 hover:text-foreground">Create one by hand</Link>.
        </p>
      </Step>
    </ol>

    <details className="group mt-14 max-w-4xl rounded-lg border">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium marker:hidden hover:bg-muted/40">
        <ChevronRight className="size-4 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
        What your agent can do
      </summary>
      <div className="border-t px-4 py-4">
        <div className="grid gap-3 md:grid-cols-3">
          {TOOL_GROUPS.map((g) => (
            <div key={g.title} className="flex flex-col rounded-lg border p-4">
              <h3 className="text-sm font-semibold">{g.title}</h3>
              <p className="mt-1 text-sm text-pretty text-muted-foreground">{g.body}</p>
              <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={`${g.title} tools`}>
                {g.tools.map((t) => <li key={t} className="rounded-md border bg-muted/50 px-1.5 py-0.5 font-mono text-[11.5px]">{t}</li>)}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Agent names are shown as your agent reports them. Prefer skills? The authoring guide is also in {code(skill)}.
        </p>
      </div>
    </details>

    <p className="mt-6 max-w-4xl text-sm text-muted-foreground">
      Only agents on this machine can connect for now. For others, upload their files on a problem&apos;s Evaluate page.
    </p>
  </>;
}
