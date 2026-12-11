import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading } from "@/components/layout/SectionHeading";
import { BugHunt } from "@/components/game/BugHunt";
import { siteConfig } from "@/data/site";

const TITLE = "Games";
const DESCRIPTION = "Bug Hunt: a small browser game by Lakshya Tiwari. Squash bugs before they reach production.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: `${siteConfig.url}/games`,
  },
  openGraph: {
    title: `${TITLE} | ${siteConfig.name}`,
    description: DESCRIPTION,
    url: `${siteConfig.url}/games`,
    siteName: siteConfig.name,
    type: "website",
  },
};

export default function GamesPage() {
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
          title="Bug Hunt"
          description="A small break from reading. Squash the bugs before they reach production, but leave the features alone."
          className="!mb-8"
        />

        <BugHunt />
      </div>
    </main>
  );
}
