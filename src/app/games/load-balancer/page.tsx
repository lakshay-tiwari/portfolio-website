import type { Metadata } from "next";
import { LoadBalancer } from "@/components/game/LoadBalancer";
import { siteConfig } from "@/data/site";

const TITLE = "Load Balancer";
const DESCRIPTION =
  "Load Balancer: a small browser game by Lakshya Tiwari. Route every request before it times out without overloading a server.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: `${siteConfig.url}/games/load-balancer`,
  },
  openGraph: {
    title: `${TITLE} | ${siteConfig.name}`,
    description: DESCRIPTION,
    url: `${siteConfig.url}/games/load-balancer`,
    siteName: siteConfig.name,
    type: "website",
  },
};

export default function LoadBalancerPage() {
  return (
    <>
      <p className="mb-5 text-sm text-gray-600 dark:text-gray-400 max-w-xl">
        Route every request before it times out, and don&apos;t let any server go past 100%.
      </p>
      <LoadBalancer />
    </>
  );
}
