import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import { HeroLoop } from "@/components/hero-loop";
import { buttonVariants } from "@/components/ui/button";
import { FIRST_PROBLEM } from "@/lib/connect";
import { listEvaluations, systemOf } from "@/lib/project";

export const metadata = { title: { absolute: "Engineering Evals" } };

/** Home of a local app: what this is, and the one way in. */
export default async function Home() {
  await connection(); // project state, read on every request
  const evaluations = listEvaluations();
  const sample = evaluations.find((e) => systemOf(e.submission).kind === "example");

  return (
    <div className="flex min-h-[calc(100dvh-13rem)] flex-col justify-center pb-8">
      <section aria-labelledby="what" className="text-center">
        <h1 id="what" className="mx-auto max-w-[22ch] text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Evals for your engineering agent</h1>
        <p className="mx-auto mt-4 max-w-[58ch] text-base text-balance text-muted-foreground sm:text-lg">
          Your agent solves engineering tasks. The harness grades what it delivers, requirement by requirement, with
          engineering tools, and keeps the evidence.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <Link href="/connect" className={buttonVariants({ variant: "secondary", size: "lg" })}>
            Connect your agent
          </Link>
          <Link href={sample ? `/evaluate/${sample.id}` : `/evaluate/new?problem=${FIRST_PROBLEM}#example`} className="group inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            {sample ? "Open a sample evaluation" : "Try a prepared example"}
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <figure className="mx-auto mt-14 w-full max-w-4xl">
        <HeroLoop />
      </figure>
    </div>
  );
}
