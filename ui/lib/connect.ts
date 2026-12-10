import path from "node:path";
import { PROJECT } from "@/lib/sources";

/** How an agent connects to this workspace's MCP endpoint. One source for the Connect page and the home page. */
export function connectInfo() {
  const url = `http://127.0.0.1:${process.env.EVALS_PORT}/mcp`;
  const tokenFile = path.join(PROJECT ?? "", ".evals", "mcp-token");
  return {
    url,
    tokenFile,
    commands: {
      // The token goes straight into Codex's config as a header, so the Codex app and the CLI both use it without an
      // environment variable (the app never sees a terminal's exports).
      codex: `codex mcp remove engineering-evals >/dev/null 2>&1\ncat >> ~/.codex/config.toml <<EOF\n\n[mcp_servers.engineering-evals]\nurl = "${url}"\nhttp_headers = { Authorization = "Bearer $(cat ${tokenFile})" }\nEOF`,
      claude: `claude mcp add --transport http engineering-evals ${url} \\\n  --header "Authorization: Bearer $(cat ${tokenFile})"`,
      other: JSON.stringify({ mcpServers: { "engineering-evals": { url, headers: { Authorization: "Bearer <contents of the token file>" } } } }, null, 2),
    },
  };
}

export const FIRST_PROBLEM = "cantilever-beam-sizing-verified";

export function solvePrompt(agent = "<your agent name>") {
  return `Use the engineering-evals MCP server. List the problems, take ${FIRST_PROBLEM}, solve it in a new folder `
    + `in the current directory, and submit that folder with submit_work as system "${agent}". `
    + "Tell me the evaluation id when it is submitted.";
}

/** Copyable prompts for the Connect page: one setup (MCP), then plain requests. `where` says which folder to start the
 * agent in, because the server refuses work folders inside the project and authoring writes into the project. */
export function agentPrompts(project: string) {
  return [
    { key: "solve", title: "Solve a problem", where: "Start your agent in a folder outside the project, such as ~/evals-work",
      prompt: `Use the engineering-evals MCP server: take ${FIRST_PROBLEM}, solve it in a new folder here, and submit that folder with submit_work as system "my-agent".` },
    { key: "results", title: "See the result", where: "In the same session, after it submits",
      prompt: "Use the engineering-evals MCP server: show me the result of the evaluation you just submitted, and explain what failed." },
    { key: "compare", title: "Compare two evaluations", where: "Copy the earlier evaluation's id from its page under Evaluations",
      prompt: "Use the engineering-evals MCP server: compare the evaluation you just submitted with evaluation <earlier id>, and tell me what changed." },
    { key: "author", title: "Bring your own problem", where: `Start your agent in your project folder, ${project}, with the brief saved there`,
      prompt: "Use the engineering-evals MCP server: read the authoring guide, then turn brief.md into a qualified problem named my-problem. Ask me about anything the brief leaves open." },
  ];
}

/** Prompts for one problem: solve and submit it, see the result, compare, and (for your own problems) change or qualify it. */
export function problemPrompts(key: string) {
  return {
    solve: { title: "Solve and submit", where: "Start your agent in a folder outside the project, such as ~/evals-work",
      prompt: `Use the engineering-evals MCP server: take ${key}, solve it in a new folder here, and submit that folder with submit_work as system "my-agent".` },
    result: { title: "See the result", where: "In the same session, after it submits",
      prompt: "Use the engineering-evals MCP server: show me the result of the evaluation you just submitted, and explain what failed." },
    compare: { title: "Compare with an earlier run", where: "Copy the earlier evaluation's id from its page under Evaluations",
      prompt: "Use the engineering-evals MCP server: compare the evaluation you just submitted with evaluation <earlier id>, and tell me what changed." },
    change: (file: string) =>
      `Use the engineering-evals MCP server: read the authoring guide, then in the problem ${key} change problems/${key.replace(/^project\//, "")}/${file}: <what to change>. Then validate and qualify it.`,
    qualify: `Use the engineering-evals MCP server: validate and qualify the problem ${key.replace(/^project\//, "")}, and tell me if any grader test fails.`,
  };
}
