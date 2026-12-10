import path from "node:path";
import { fmt } from "@/lib/summary";
import { loadCollection, queryValue, workspaceHref } from "@/lib/workspace";

/**
 * Arriving at a problem from a collection: the way back to it, and, when the collection runs the problem with its own
 * inputs, those inputs. That is the only thing a collection adds to a problem, so it is said on the problem's page.
 */
export function collectionBack(query: Record<string, string | string[] | undefined>, dir: string) {
  const collection = loadCollection(queryValue(query.collection));
  if (!collection) return null;
  const entry = collection.entries.find((e) => path.resolve(e.dir) === path.resolve(dir));
  const inputs = entry?.inputsValue ? Object.entries(entry.inputsValue) : [];
  return {
    back: { href: workspaceHref({ collection: collection.id }), label: collection.name },
    note: inputs.length ? (
      <p className="rounded-md border border-dashed px-3 py-2 text-xs">
        In <span className="font-medium">{collection.name}</span> this problem runs with its own inputs:{" "}
        {inputs.map(([k, v], i) => <span key={k}>{i ? " · " : ""}<span className="text-muted-foreground">{k}</span> <span className="font-mono">{typeof v === "object" ? JSON.stringify(v) : fmt(v)}</span></span>)}
      </p>
    ) : undefined,
  };
}
