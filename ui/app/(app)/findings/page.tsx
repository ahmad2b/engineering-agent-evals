import { redirect } from "next/navigation";

// Findings now live on the single Research page and in FINDINGS.md; keep old links working.
export default function FindingsPage() {
  redirect("/research");
}
