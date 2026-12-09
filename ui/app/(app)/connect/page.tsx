import path from "node:path";
import Link from "next/link";
import { Callout, SectionTitle } from "@/components/evidence";
import { PageHeader } from "@/components/labels";
import { CommandLine, ReadOnlyNote } from "@/components/workspace-actions";
import { PROJECT, ROOT } from "@/lib/sources";
import { actionsEnabled } from "@/lib/trust";

export const metadata = { title: "Connect an agent" };

const TOOLS: [string, string][] = [
  ["list_problems", "the problems available, yours included"],
  ["get_problem", "one problem's statement, input files (as a local folder) and deliverables; never its evaluator"],
  ["submit_work", "hand over a folder of deliverables; returns a receipt, not a verdict"],
  ["get_status", "whether the evaluation is still running"],
  ["get_result · compare", "verdicts and evidence, or two evaluations side by side: only when you ask the agent for them"],
  ["create_problem · validate_problem · qualify_problem · problem_status", "author your own problems"],
];

export default function ConnectPage() {
  if (!actionsEnabled() || !PROJECT) return <><PageHeader title="Connect an agent" /><div className="mt-6"><ReadOnlyNote /></div></>;
  const url = `http://127.0.0.1:${process.env.EVALS_PORT}/mcp`;
  const tokenFile = path.join(PROJECT, ".evals", "mcp-token");
  const skill = path.join(ROOT, "skills", "engineering-eval-problem");
  const prompt = "Use the engineering-evals MCP server. List the problems, take cantilever-beam-sizing-verified, solve it in a new folder "
    + "in the current directory, and submit that folder with submit_work as system \"<your agent name>\". "
    + "Tell me the evaluation id when it is submitted.";
  return <>
    <PageHeader title="Connect an agent">
      Your agent connects once through MCP. It reads a problem, does the work in its own environment with its own tools, and submits the
      folder of deliverables. The evaluator here checks those files independently and the result appears under Systems.
    </PageHeader>

    <SectionTitle id="server">1. The server</SectionTitle>
    <dl className="grid max-w-3xl gap-2 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
      <dt className="text-muted-foreground">Address</dt><dd className="font-mono text-xs break-all">{url}</dd>
      <dt className="text-muted-foreground">Transport</dt><dd>Streamable HTTP, this machine only</dd>
      <dt className="text-muted-foreground">Bearer token</dt><dd><span className="font-mono text-xs break-all">{tokenFile}</span><span className="text-muted-foreground"> (kept across restarts; keep it private)</span></dd>
    </dl>
    <p className="mt-2 max-w-[75ch] text-xs text-muted-foreground">The port is the one <code className="font-mono">./evals start</code> printed. If it changes because the usual port was busy, update the address in your agent.</p>

    <SectionTitle id="add">2. Add it to your agent</SectionTitle>
    <div className="grid max-w-4xl gap-5 text-sm">
      <div className="grid gap-1.5"><span className="font-medium">Codex</span>
        <CommandLine command={`export EVALS_MCP_TOKEN="$(cat ${tokenFile})"\ncodex mcp add engineering-evals --url ${url} --bearer-token-env-var EVALS_MCP_TOKEN`} />
        <span className="text-xs text-muted-foreground">Codex reads the token from that variable, so export it in the shell (or profile) that starts Codex.</span></div>
      <div className="grid gap-1.5"><span className="font-medium">Claude Code</span>
        <CommandLine command={`claude mcp add --transport http engineering-evals ${url} --header "Authorization: Bearer $(cat ${tokenFile})"`} /></div>
      <div className="grid gap-1.5"><span className="font-medium">Any other MCP client</span>
        <CommandLine command={JSON.stringify({ mcpServers: { "engineering-evals": { url, headers: { Authorization: "Bearer <contents of the token file>" } } } }, null, 2)} />
        <span className="text-xs text-muted-foreground">The exact file and key names depend on the client; the address and header are what matter.</span></div>
    </div>

    <SectionTitle id="try">3. Ask it to solve a problem</SectionTitle>
    <p className="mb-2 max-w-[75ch] text-sm">Create a work folder outside your evaluation project (for example <code className="font-mono">mkdir ~/evals-work</code>), start your agent there so it can write to it, and ask, for example:</p>
    <CommandLine command={prompt} />
    <ul className="mt-3 grid max-w-[80ch] gap-1 text-sm text-muted-foreground">
      <li>Work in a folder outside your evaluation project: the server refuses folders inside it, and keeping the solving agent away from the evaluator files keeps the evaluation honest.</li>
      <li>One evaluation runs at a time. Run it again after changing your system, then compare the two evaluations.</li>
      <li>The agent gets a receipt, not the verdict. Review results under <Link href="/systems" className="underline underline-offset-4 hover:text-foreground">Systems</Link>, or ask your agent to call <code className="font-mono">get_result</code>.</li>
      <li>Evaluations are grouped by the agent name you give in the prompt. Without one, the MCP client&apos;s own name is used (Codex reports itself as <code className="font-mono">codex-mcp-client</code>). Names are shown as reported, not verified.</li>
    </ul>

    <SectionTitle id="author">4. Bring your own problems</SectionTitle>
    <p className="mb-2 max-w-[75ch] text-sm">Install the authoring skill, then ask your agent to turn your engineering brief and reference material into a qualified problem.</p>
    <CommandLine command={`cp -r ${skill} ~/.codex/skills/       # Codex\ncp -r ${skill} ~/.claude/skills/      # Claude Code`} />
    <p className="mt-2 max-w-[75ch] text-sm text-muted-foreground">Start the authoring agent in your evaluation project (<code className="font-mono">{PROJECT}</code>), because it writes the problem&apos;s files under <code className="font-mono">problems/</code> there; put your brief and reference material where it can read them. Use a separate session, started outside the project, to solve the problem afterwards. You can also <Link href="/problems/new" className="underline underline-offset-4 hover:text-foreground">create one by hand</Link>.</p>

    <SectionTitle id="tools">What the agent can do</SectionTitle>
    <dl className="grid max-w-4xl gap-x-6 gap-y-1.5 text-sm sm:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      {TOOLS.map(([t, d]) => <div key={t} className="contents"><dt className="font-mono text-xs">{t}</dt><dd className="text-muted-foreground">{d}</dd></div>)}
    </dl>

    <div className="mt-8 max-w-3xl"><Callout>Only agents on this machine can connect for now. For an agent running elsewhere, open a problem&apos;s Evaluate page and upload the files it produced.</Callout></div>
  </>;
}
