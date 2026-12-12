import type { ReactNode } from "react";
import Link from "next/link";
import { SectionHeading } from "@/components/layout/SectionHeading";
import { GameTabs } from "@/components/game/GameTabs";

export default function GamesLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen pt-28 pb-20 md:pb-28">
      <div className="section-container">
        <div className="mb-6 flex items-center gap-2 text-xs font-mono text-gray-500 dark:text-gray-400">
          <Link href="/" className="hover:text-primary-500 transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-gray-900 dark:text-white font-medium">games</span>
        </div>

        <SectionHeading
          as="h1"
          title="Games"
          description="Two small games that get harder the longer you last. Your best scores are saved in this browser."
          className="!mb-6"
        />

        <GameTabs />
        {children}
      </div>
    </main>
  );
}
