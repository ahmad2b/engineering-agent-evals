import { redirect } from "next/navigation";

// The command line reference now lives under Guide; keep old links working.
export default function ExtendPage() {
  redirect("/guide/command-line");
}
