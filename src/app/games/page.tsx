import type { Metadata } from "next";
import { BugHunt } from "@/components/game/BugHunt";
import { siteConfig } from "@/data/site";

const TITLE = "Bug Hunt";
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

export default function BugHuntPage() {
  return (
    <>
      <p className="mb-5 text-sm text-gray-600 dark:text-gray-400 max-w-xl">
        Squash the bugs before they reach production, but leave the features alone.
      </p>
      <BugHunt />
    </>
  );
}
