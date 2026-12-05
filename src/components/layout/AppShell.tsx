"use client";

import { Show, UserButton } from "@clerk/nextjs";
import { Compass, Crown, Puzzle, Swords } from "lucide-react";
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
  { href: "/play", label: "Play", icon: Crown, matchPrefix: "/play" },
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
    <div className="flex min-h-[100dvh] flex-col bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-2 rounded-md text-ink"
          >
            <span
              aria-hidden="true"
              className="font-serif text-[1.6rem] leading-none text-accent"
            >
              &#9822;
            </span>
            <span className="font-serif text-lg font-semibold tracking-tight sm:text-xl">
              Chess Tutor
            </span>
          </Link>

          {/* Inline navigation on iPad Landscape & Desktop (>= lg) */}
          <nav
            aria-label="Primary"
            className="hidden h-full items-stretch gap-1 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = isNavActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-11 items-center gap-1.5 px-3.5 text-sm transition-colors ${
                    active
                      ? "font-semibold text-ink"
                      : "font-medium text-ink-3 hover:text-ink"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.href === "/puzzles" && duePuzzlesCount > 0 && (
                    <span className="tabular rounded-[4px] bg-warn/15 px-1.5 text-[11px] font-semibold leading-5 text-warn">
                      {duePuzzlesCount}
                    </span>
                  )}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3.5 -bottom-px h-0.5 rounded-full bg-accent"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right utility strip: rating + auth */}
          <div className="flex items-center gap-3">
            <div
              className="flex items-baseline gap-1.5"
              aria-label={`Estimated rating ${estimatedElo}`}
            >
              <span className="tabular font-serif text-lg font-semibold text-ink">
                {estimatedElo}
              </span>
              <span className="eyebrow !tracking-[0.08em]">Elo</span>
            </div>

            {clerkEnabled ? (
              <>
                <Show when="signed-in">
                  <UserButton />
                </Show>
                <Show when="signed-out">
                  <Link
                    href="/sign-in"
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md bg-ink px-4 text-sm font-semibold text-paper transition hover:opacity-90"
                  >
                    Sign in
                  </Link>
                </Show>
              </>
            ) : (
              <span className="hidden border-l border-line pl-3 text-xs text-ink-3 sm:inline">
                Local study
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main content (extra bottom padding below lg clears the tab bar) */}
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 pt-4 pb-28 sm:px-6 sm:pt-6 lg:pb-12">
        {children}
      </main>

      {/* Thumb-reachable bottom tab bar for phone & iPad portrait (< lg) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 backdrop-blur-md lg:hidden"
        style={{ paddingBottom: "var(--safe-bottom)" }}
      >
        <ul className="mx-auto grid max-w-2xl grid-cols-4 px-2">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(pathname, item);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-2 text-[11px] transition-colors ${
                    active
                      ? "font-semibold text-ink"
                      : "font-medium text-ink-3 hover:text-ink-2"
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 h-0.5 w-10 rounded-full bg-accent"
                    />
                  )}
                  <span className="relative">
                    <Icon
                      className={`h-5 w-5 ${active ? "text-accent" : ""}`}
                      strokeWidth={active ? 2.1 : 1.6}
                      aria-hidden="true"
                    />
                    {item.href === "/puzzles" && duePuzzlesCount > 0 && (
                      <span className="tabular absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-warn px-1 text-[10px] font-bold text-on-accent">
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
