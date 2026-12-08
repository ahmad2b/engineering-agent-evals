import { AppShell } from "@/components/app-shell";
import { PROJECT } from "@/lib/sources";

// Working screens share the sidebar: problems, evaluations, collections, extension, guide and research.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell project={PROJECT ?? undefined}>{children}</AppShell>;
}
