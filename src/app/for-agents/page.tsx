import type { Metadata } from "next";
import Link from "next/link";
import { getPortfolioMarkdown, getPortfolioData } from "@/data/agentPortfolio";
import { AgentReader } from "@/components/agents/AgentReader";
import { siteConfig } from "@/data/site";

const AGENTS_TITLE = "AI Agent & Machine-Readable Profile";
const AGENTS_DESCRIPTION =
  "Complete professional portfolio data for Lakshya Tiwari (Software Engineer) formatted for AI agents, LLMs, and automated tools in structured Markdown and JSON.";

export const metadata: Metadata = {
  title: AGENTS_TITLE,
  description: AGENTS_DESCRIPTION,
  alternates: {
    canonical: `${siteConfig.url}/for-agents`,
    types: {
      "text/markdown": "/for-agents.md",
      "application/json": "/api/portfolio",
      "text/plain": "/llms.txt",
    },
  },
  openGraph: {
    title: `${AGENTS_TITLE} | ${siteConfig.name}`,
    description: AGENTS_DESCRIPTION,
    url: `${siteConfig.url}/for-agents`,
    siteName: siteConfig.name,
    type: "website",
    images: [
      {
        url: siteConfig.bannerImage,
        width: 1200,
        height: 675,
        alt: `${AGENTS_TITLE} — ${siteConfig.name}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${AGENTS_TITLE} | ${siteConfig.name}`,
    description: AGENTS_DESCRIPTION,
    creator: "@Lakshya_tiwari_",
    images: [siteConfig.bannerImage],
  },
};

export default function ForAgentsPage() {
  const markdown = getPortfolioMarkdown();
  const data = getPortfolioData();

  return (
    <main id="main" className="pt-24 sm:pt-28 pb-16 md:pb-20 min-h-screen section-gradient-cool">
      <div className="section-container">
        {/* Breadcrumb / Top link */}
        <div className="mb-6 flex items-center gap-2 text-xs font-mono text-gray-500 dark:text-gray-400">
          <Link href="/" className="hover:text-primary-500 transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-gray-900 dark:text-white font-medium">for-agents</span>
        </div>

        {/* Interactive Reader with Copy, Download & Formatted/Raw Views */}
        <AgentReader markdown={markdown} data={data} />
      </div>
    </main>
  );
}
