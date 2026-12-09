import Link from "next/link";
import { notFound } from "next/navigation";
import { ResultComparisonView } from "@/components/result-comparison";
import { getEvaluation } from "@/lib/project";
import { presentation } from "@/lib/presentation";
import { allResults, compareResults } from "@/lib/results";
import { queryValue, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "Compare evaluations" };

/** Two evaluations of the same problem, requirement by requirement. A is the baseline, B the candidate. */
export default async function CompareEvaluations({ searchParams }: { searchParams: WorkspaceParams }) {
  const query = await searchParams;
  const ea = getEvaluation(queryValue(query.a) ?? "");
  const eb = getEvaluation(queryValue(query.b) ?? "");
  if (!ea || !eb) notFound();
  const results = allResults();
  const a = results.find((r) => r.href === `/evaluate/${ea.id}`);
  const b = results.find((r) => r.href === `/evaluate/${eb.id}`);
  if (!a || !b) notFound();
  const comparison = await compareResults(a.id, b.id);
  return <>
    <Link className="text-sm text-muted-foreground hover:text-foreground hover:underline" href={`/evaluate/${eb.id}`}>Back to the evaluation</Link>
    <h1 className="mt-2 text-2xl font-semibold tracking-tight text-balance">Compare: {presentation(ea.submission.problem, {}).title}</h1>
    <p className="mt-1 mb-6 text-sm text-muted-foreground">A is the baseline and B the candidate. Changes are decided requirement by requirement, regressions first.</p>
    <ResultComparisonView a={a} b={b} comparison={comparison} />
    <Link className="mt-3 inline-block text-xs underline underline-offset-4" href={`/evaluate/compare?a=${eb.id}&b=${ea.id}`}>Swap A and B</Link>
  </>;
}
