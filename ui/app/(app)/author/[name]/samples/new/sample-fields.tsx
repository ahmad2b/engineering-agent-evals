"use client";
// Whether the sample is a correct answer (passes everything) or a wrong one, and for a wrong one, what each requirement should conclude.
import { useState } from "react";

type Req = { id: string; kind: string; statement: string };

export function SampleFields({ requirements }: { requirements: Req[] }) {
  const [kind, setKind] = useState<"correct" | "wrong">("correct");
  return (
    <div className="grid gap-3">
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">This answer is</legend>
        <label className="flex items-start gap-2 text-sm">
          <input type="radio" name="kind" value="correct" checked={kind === "correct"} onChange={() => setKind("correct")} className="mt-1" />
          <span><span className="font-medium">Correct</span><span className="text-muted-foreground">: it should pass every requirement.</span></span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="radio" name="kind" value="wrong" checked={kind === "wrong"} onChange={() => setKind("wrong")} className="mt-1" />
          <span><span className="font-medium">Wrong</span><span className="text-muted-foreground">: it should fail specific requirements.</span></span>
        </label>
      </fieldset>
      {kind === "wrong" ? (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b"><th className="px-3 py-2 font-medium">Requirement</th><th className="w-44 px-3 py-2 font-medium">Expected outcome</th></tr>
            </thead>
            <tbody>
              {requirements.map((r) => (
                <tr key={r.id} className="border-t align-top">
                  <td className="px-3 py-2">
                    <label htmlFor={`expect-${r.id}`} className="font-mono text-xs">{r.id}</label>
                    <span className="ml-2 text-xs text-muted-foreground">{r.kind}</span>
                    <p className="text-sm text-muted-foreground">{r.statement}</p>
                  </td>
                  <td className="px-3 py-2">
                    <select id={`expect-${r.id}`} name={`expect:${r.id}`} defaultValue="" className="w-full rounded-md border bg-background px-2 py-1.5 text-sm">
                      <option value="">Not checked</option>
                      <option value="fail">Must fail</option>
                      <option value="pass">Must pass</option>
                      <option value="unmeasured">Cannot be measured</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
