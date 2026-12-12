"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const GAMES = [
  { href: "/games", label: "Bug Hunt" },
  { href: "/games/load-balancer", label: "Load Balancer" },
];

/** Switches between games. Each game is its own route, so only one ever runs. */
export function GameTabs() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Choose a game"
      className="mb-5 inline-flex gap-1 p-1 rounded-full bg-gray-100 dark:bg-white/[0.04] ring-1 ring-gray-200 dark:ring-white/[0.06]"
    >
      {GAMES.map((game) => {
        const active = pathname === game.href;
        return (
          <Link
            key={game.href}
            href={game.href}
            aria-current={active ? "page" : undefined}
            className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
              active
                ? "bg-white dark:bg-white/10 text-gray-900 dark:text-white shadow-sm"
                : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            }`}
          >
            {game.label}
          </Link>
        );
      })}
    </nav>
  );
}
