"use client";

import { Show, UserButton } from "@clerk/nextjs";
import { BookOpen, Compass, Puzzle, Swords, Trophy } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

interface NavItem {
  href: string;
  label: string;
  icon: typeof Compass;
  matchPrefix?: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Roadmap", icon: Compass },
  { href: "/puzzles", label: "Puzzles", icon: Puzzle, matchPrefix: "/puzzles" },
  {
    href: "/sparring",
    label: "Sparring",
    icon: Swords,
    matchPrefix: "/sparring",
  },
  { href: "/play", label: "Play", icon: BookOpen, matchPrefix: "/play" },
];

export interface AppShellProps {
  children: ReactNode;
  clerkEnabled: boolean;
  estimatedElo?: number;
  duePuzzlesCount?: number;
}

function isNavActive(pathname: string, item: NavItem): boolean {
  if (item.href === "/") {
    return pathname === "/" || pathname.startsWith("/levels");
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function AppShell({
  children,
  clerkEnabled,
  estimatedElo: initialElo = 650,
  duePuzzlesCount: initialDue = 0,
}: AppShellProps) {
  const pathname = usePathname() ?? "/";
  const [estimatedElo, setEstimatedElo] = useState(initialElo);
  const [duePuzzlesCount, setDuePuzzlesCount] = useState(initialDue);

  useEffect(() => {
    let cancelled = false;
    async function refreshProfile() {
      try {
        const res = await fetch("/api/profile", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          user?: { estimatedElo?: number };
          stats?: { duePuzzlesCount?: number };
        };
        if (cancelled) return;
        if (typeof data.user?.estimatedElo === "number") {
          setEstimatedElo(data.user.estimatedElo);
        }
        if (typeof data.stats?.duePuzzlesCount === "number") {
          setDuePuzzlesCount(data.stats.duePuzzlesCount);
        }
      } catch {
        // ignore transient offline fetch errors
      }
    }

    void refreshProfile();
    const handler = () => void refreshProfile();
    window.addEventListener("chess-tutor:stats-updated", handler);
    return () => {
      cancelled = true;
      window.removeEventListener("chess-tutor:stats-updated", handler);
    };
  }, [pathname]);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0b1117] text-slate-100">
      {/* Compact Sticky Top Header (All form factors; inline nav shown on iPad Landscape & Desktop >= lg) */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0b1117]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-3 sm:px-5">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-2.5 rounded-lg px-1 font-semibold tracking-tight text-slate-50"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Trophy className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base sm:text-lg">Chess Tutor</span>
          </Link>

          {/* Inline navigation on iPad Landscape & Desktop (>= lg) */}
          <nav
            aria-label="Primary"
            className="hidden items-center gap-1 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = isNavActive(pathname, item);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-sm font-medium transition ${
                    active
                      ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40"
                      : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.href === "/puzzles" && duePuzzlesCount > 0 && (
                    <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-xs font-semibold text-amber-300">
                      {duePuzzlesCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Utility Strip: Elo badge + Auth */}
          <div className="flex items-center gap-2">
            <div
              className="flex min-h-9 items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/90 px-3 text-xs font-semibold text-emerald-300"
              aria-label={`Estimated rating ${estimatedElo}`}
            >
              <span className="text-slate-400">Elo</span>
              <span>{estimatedElo}</span>
            </div>

            {clerkEnabled ? (
              <>
                <Show when="signed-in">
                  <UserButton />
                </Show>
                <Show when="signed-out">
                  <Link
                    href="/sign-in"
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                  >
                    Sign In
                  </Link>
                </Show>
              </>
            ) : (
              <span className="hidden rounded-full border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 text-[11px] font-medium text-slate-400 sm:inline-flex">
                Local Study
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area (extra bottom padding on Phone & iPad Portrait to clear bottom tab bar) */}
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-3 pt-3 pb-24 sm:px-5 sm:pt-4 lg:pb-8">
        {children}
      </main>

      {/* Thumb-Reachable Bottom Tab Bar for Phone Portrait & iPad Portrait (< lg) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800/90 bg-[#0b1117]/95 backdrop-blur-md lg:hidden"
        style={{ paddingBottom: "var(--safe-bottom)" }}
      >
        <ul className="mx-auto grid max-w-2xl grid-cols-4 px-1 py-1">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(pathname, item);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-emerald-500/12 text-emerald-300"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0.5 h-1 w-8 rounded-full bg-emerald-400"
                    />
                  )}
                  <span className="relative">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    {item.href === "/puzzles" && duePuzzlesCount > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-slate-950">
                        {duePuzzlesCount > 99 ? "99+" : duePuzzlesCount}
                      </span>
                    )}
                  </span>
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
