import Link from "next/link";
import { ThemeSwitch } from "@/components/app-shell";
import { TooltipProvider } from "@/components/ui/tooltip";

// The homepage is an introduction, not a working screen: full width, a plain header, direct links into the workspace.
const LINKS = [
  { href: "/systems", label: "Systems" },
  { href: "/problems", label: "Problems" },
  { href: "/evaluate", label: "Evaluations" },
  { href: "/connect", label: "Connect" },
  { href: "/workspace", label: "Collections" },
  { href: "/guide", label: "Guide" },
];

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:ring-2 focus:ring-ring">Skip to content</a>
      <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center gap-6 px-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2 text-sm font-semibold tracking-tight whitespace-nowrap">
            <span aria-hidden="true" className="grid size-6 place-items-center rounded-md border font-mono text-[11px]">EE</span>Engineering Evals
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-1 text-sm sm:flex">
            {LINKS.map((l) => <Link key={l.href} href={l.href} className="rounded-md px-2.5 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">{l.label}</Link>)}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden sm:block"><TooltipProvider delay={300}><ThemeSwitch compact={false} /></TooltipProvider></div>
            <Link href="/systems" className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-sm font-medium whitespace-nowrap text-primary-foreground hover:bg-primary/90">Open workspace</Link>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-[1200px] px-4 pt-10 pb-24 sm:px-8 lg:pt-14">{children}</main>
    </div>
  );
}
