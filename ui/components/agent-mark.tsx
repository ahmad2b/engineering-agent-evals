import { Plug } from "lucide-react";

/**
 * Small mark beside each agent name on the Connect page. Codex and Claude Code get their makers' marks once the
 * SVGs are added; other clients use a neutral plug glyph.
 */
export function AgentMark({ agent }: { agent: "codex" | "claude" | "other" }) {
  if (agent === "other") return <Plug className="size-4" aria-hidden="true" />;
  return null;
}
