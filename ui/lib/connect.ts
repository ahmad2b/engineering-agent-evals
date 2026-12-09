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
      codex: `export EVALS_MCP_TOKEN="$(cat ${tokenFile})"\ncodex mcp add engineering-evals --url ${url} --bearer-token-env-var EVALS_MCP_TOKEN`,
      claude: `claude mcp add --transport http engineering-evals ${url} --header "Authorization: Bearer $(cat ${tokenFile})"`,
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
