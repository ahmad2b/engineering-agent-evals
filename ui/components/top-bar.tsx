"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Library", match: (p: string) => p === "/" || p.startsWith("/problems") },
  { href: "/evaluate", label: "Evaluate", match: (p: string) => p.startsWith("/evaluate") || p.startsWith("/jobs") },
  { href: "/workspace", label: "Collections", match: (p: string) => p.startsWith("/workspace") },
  { href: "/extend", label: "Extend", match: (p: string) => p.startsWith("/extend") },
  { href: "/research", label: "Research", match: (p: string) => ["/research", "/runs", "/compare"].some((r) => p.startsWith(r)), muted: true },
];

export function TopBar() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="mx-auto flex h-12 w-full max-w-[1280px] items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <Link href="/" className="text-sm font-semibold tracking-tight whitespace-nowrap">
          <span className="sm:hidden">Evals</span>
          <span className="hidden sm:inline">Engineering Evals</span>
        </Link>
        <nav aria-label="Main" className="flex min-w-0 items-center gap-1 overflow-x-auto py-1 text-sm">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={n.match(path) ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-md px-2 py-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                n.match(path) && "text-foreground",
                n.muted && "ml-2 text-xs",
              )}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto shrink-0">
          <ThemeSwitch />
        </div>
      </div>
    </header>
  );
}

const subscribeToHydration = () => () => undefined;

function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const options = [
    { value: "system", label: "System theme", Icon: Monitor },
    { value: "light", label: "Light theme", Icon: Sun },
    { value: "dark", label: "Dark theme", Icon: Moon },
  ];
  return (
    <div role="radiogroup" aria-label="Theme" className="flex items-center rounded-md border p-0.5">
      {options.map(({ value, label, Icon }) => {
        const active = mounted && theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => setTheme(value)}
            className={cn(
              "grid size-6 place-items-center rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              active && "bg-muted text-foreground",
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
