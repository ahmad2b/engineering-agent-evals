import { redirect } from "next/navigation";

// Agents now have their own view on the Evaluations page; keep old links working.
export default function SystemsPage() {
  redirect("/evaluate?view=agents");
}
