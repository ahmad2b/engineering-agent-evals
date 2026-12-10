"use client";
// Persistent navigation: what the project is, the problems, the user's work, extension, and the research record.
// Collapses to icons on desktop (remembered), and becomes a drawer below lg.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Cable,
  BookOpen, Boxes, ChevronRight, Lightbulb, ChevronsLeft, ChevronsRight, FlaskConical, GitCompareArrows, Home, Layers, LibraryBig, Menu, Monitor, Moon,
  ScrollText, Sun, X,
} from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/** A tooltip only where the visible label is hidden (the collapsed rail, icon-only buttons). It also shows on keyboard focus. */
function Tip({ label, show, side = "right", children }: { label: string; show: boolean; side?: "right" | "top"; children: React.ReactElement }) {
  if (!show) return children;
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent side={side} sideOffset={8}>{label}</TooltipContent>
    </Tooltip>
  );
}

type Sub = { href: string; label: string; match: (p: string) => boolean };
type Item = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; match: (p: string) => boolean; children?: Sub[] };

const GROUPS: { label?: string; items: Item[]; muted?: boolean }[] = [
  { items: [{ href: "/", label: "Overview", icon: Home, match: (p) => p === "/" }] },
  { label: "Evaluate", items: [
    { href: "/evaluate", label: "Evaluations", icon: FlaskConical, match: (p) => p.startsWith("/evaluate") || p.startsWith("/jobs") },
    { href: "/problems", label: "Problems", icon: LibraryBig, match: (p) => p === "/problems" || (p.startsWith("/problems/") && !p.endsWith("/derive")) },
    { href: "/workspace", label: "Collections", icon: Boxes, match: (p) => p.startsWith("/workspace") },
  ] },
  { label: "Build on it", items: [
    { href: "/connect", label: "Connect an agent", icon: Cable, match: (p) => p.startsWith("/connect") },
    { href: "/guide", label: "Guide", icon: BookOpen, match: (p) => p.startsWith("/guide"), children: [
      { href: "/guide", label: "Terms", match: (p) => p === "/guide" },
      { href: "/guide/questions", label: "Common questions", match: (p) => p.startsWith("/guide/questions") },
      { href: "/guide/command-line", label: "Command line", match: (p) => p.startsWith("/guide/command-line") },
    ] },
  ] },
  { label: "Research", muted: true, items: [
    { href: "/findings", label: "Findings", icon: Lightbulb, match: (p) => p.startsWith("/findings") },
    { href: "/research", label: "Problem versions", icon: Layers, match: (p) => p.startsWith("/research") || p.endsWith("/derive") },
    { href: "/runs", label: "Agent trials", icon: ScrollText, match: (p) => p.startsWith("/runs") },
    { href: "/compare", label: "Trial comparison", icon: GitCompareArrows, match: (p) => p.startsWith("/compare") },
  ] },
];

const subscribe = () => () => undefined;

export function AppShell({ children, project }: { children: React.ReactNode; project?: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);          // mobile drawer
  const [collapsed, setCollapsed] = useState(false); // desktop rail
  const [expanded, setExpanded] = useState<Record<string, boolean>>({}); // groups with sub-pages
  useEffect(() => { setCollapsed(localStorage.getItem("evals-sidebar") === "collapsed"); }, []);
  useEffect(() => { setOpen(false); }, [path]);
  const toggle = () => setCollapsed((c) => { localStorage.setItem("evals-sidebar", c ? "open" : "collapsed"); return !c; });

  const nav = (compact: boolean) => (
    <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-2 py-3">
      {GROUPS.map((g, i) => (
        <div key={i}>
          {g.label && !compact ? <div className={cn("px-2 pb-1 text-[11px] font-medium tracking-wide uppercase", g.muted ? "text-muted-foreground/70" : "text-muted-foreground")}>{g.label}</div> : null}
          {g.label && compact ? <div className="mx-2 mb-2 border-t" /> : null}
          <ul className="grid gap-0.5">
            {g.items.map(({ href, label, icon: Icon, match, children }) => {
              const active = match(path);
              if (children && !compact) {
                const isOpen = expanded[href] ?? active;
                return (
                  <li key={href}>
                    <button type="button" aria-expanded={isOpen} onClick={() => setExpanded((e) => ({ ...e, [href]: !isOpen }))}
                      className={cn("flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        active ? "text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{label}</span>
                      <ChevronRight className={cn("ml-auto size-4 shrink-0 transition-transform", isOpen && "rotate-90")} aria-hidden="true" />
                    </button>
                    {isOpen ? (
                      <ul className="mt-0.5 ml-4 grid gap-0.5 border-l pl-2">
                        {children.map((c) => {
                          const on = c.match(path);
                          return (
                            <li key={c.href}>
                              <Link href={c.href} aria-current={on ? "page" : undefined}
                                className={cn("flex h-7 items-center rounded-md px-2 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                                  on ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
                                <span className="truncate">{c.label}</span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                  </li>
                );
              }
              return (
                <li key={href}>
                  <Tip label={label} show={compact}>
                  <Link href={href} aria-current={active ? "page" : undefined}
                    className={cn("flex h-8 items-center gap-2.5 rounded-md px-2 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      active ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                      g.muted && !active && "text-muted-foreground/80", compact && "justify-center px-0")}>
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    {compact ? <span className="sr-only">{label}</span> : <span className="truncate">{label}</span>}
                  </Link>
                  </Tip>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const brand = (compact: boolean) => (
    <Link href="/" className={cn("flex h-12 shrink-0 items-center gap-2 border-b px-4 text-sm font-semibold tracking-tight", compact && "justify-center px-0")}>
      <span aria-hidden="true" className="grid size-6 place-items-center rounded-md border font-mono text-[11px]">EE</span>
      {compact ? <span className="sr-only">Engineering Evals</span> : <span>Engineering Evals</span>}
    </Link>
  );

  return (
    <TooltipProvider delay={300}>
    <div className="min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <aside className={cn("sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-background lg:flex", collapsed ? "w-14" : "w-60")}>
        {brand(collapsed)}
        {nav(collapsed)}
        <div className={cn("flex shrink-0 items-center gap-2 border-t p-2", collapsed ? "flex-col" : "justify-between")}>
          <ThemeSwitch compact={collapsed} />
          <Tip label={collapsed ? "Expand sidebar" : "Collapse sidebar"} show side={collapsed ? "right" : "top"}>
          <button type="button" onClick={toggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            {collapsed ? <ChevronsRight className="size-4" aria-hidden="true" /> : <ChevronsLeft className="size-4" aria-hidden="true" />}
          </button>
          </Tip>
        </div>
        {project && !collapsed ? <p className="truncate border-t px-4 py-2 font-mono text-[11px] text-muted-foreground" title={`Your project: ${project}`}>{project}</p> : null}
      </aside>

      {/* Mobile header and drawer */}
      <header className="sticky top-0 z-40 flex h-12 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur lg:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open navigation" className="grid size-8 place-items-center rounded-md hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
          <Menu className="size-4" aria-hidden="true" />
        </button>
        <Link href="/" className="text-sm font-semibold tracking-tight">Engineering Evals</Link>
      </header>
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button type="button" aria-label="Close navigation" className="absolute inset-0 bg-background/70" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col border-r bg-background">
            <div className="flex items-center justify-between border-b pr-2">{brand(false)}
              <button type="button" onClick={() => setOpen(false)} aria-label="Close navigation" className="grid size-8 place-items-center rounded-md hover:bg-muted"><X className="size-4" aria-hidden="true" /></button>
            </div>
            {nav(false)}
            <div className="border-t p-2"><ThemeSwitch compact={false} /></div>
          </aside>
        </div>
      ) : null}

      <div className="min-w-0 flex-1">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:ring-2 focus:ring-ring">Skip to content</a>
        <main id="main" className="w-full max-w-[1480px] px-4 pt-6 pb-20 sm:px-8 lg:px-12 lg:pt-8">{children}</main>
      </div>
    </div>
    </TooltipProvider>
  );
}

export function ThemeSwitch({ compact }: { compact: boolean }) {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const options = [
    { value: "system", label: "System theme", Icon: Monitor },
    { value: "light", label: "Light theme", Icon: Sun },
    { value: "dark", label: "Dark theme", Icon: Moon },
  ];
  const visible = compact ? options.filter((o) => o.value === (mounted ? theme : "system")) : options;
  return (
    <div role="radiogroup" aria-label="Theme" className={cn("flex items-center rounded-md border p-0.5", compact && "border-transparent")}>
      {visible.map(({ value, label, Icon }) => {
        const active = mounted && theme === value;
        const next = compact ? options[(options.findIndex((o) => o.value === value) + 1) % options.length].value : value;
        return (
          <Tip key={value} label={compact ? `${label}: click to change` : label} show side={compact ? "right" : "top"}>
          <button type="button" role="radio" aria-checked={active} aria-label={label}
            onClick={() => setTheme(next)}
            className={cn("grid size-6 place-items-center rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              active && !compact && "bg-muted text-foreground")}>
            <Icon className="size-3.5" aria-hidden="true" />
          </button>
          </Tip>
        );
      })}
    </div>
  );
}
