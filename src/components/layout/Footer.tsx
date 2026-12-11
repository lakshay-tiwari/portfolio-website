"use client";

import Link from "next/link";
import { ArrowUp } from "lucide-react";
import { socialLinks } from "@/data/social";
import { siteConfig } from "@/data/site";

export function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="border-t border-gray-200/80 dark:border-white/10 py-12 bg-gradient-to-b from-transparent to-gray-50/50 dark:from-transparent dark:to-transparent">
      <div className="section-container">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex flex-col items-center md:items-start gap-2">
            <Link href="/" className="text-lg font-display font-bold text-gray-900 dark:text-white">
              {siteConfig.name.split(" ").map((w) => w[0]).join("")}
              <span className="text-primary-500">.</span>
            </Link>
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center md:text-left md:max-w-[15rem]">{siteConfig.tagline}</p>
          </div>

          <div className="flex items-center gap-3">
            {socialLinks.map((social) => {
              const Icon = social.icon;
              return (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel={social.href.startsWith("http") ? "me noopener noreferrer" : "noopener noreferrer"}
                  aria-label={`${siteConfig.name} on ${social.name}`}
                  title={social.name}
                  className={`group relative p-2.5 rounded-xl border border-transparent hover:border-gray-200/80 dark:hover:border-white/10 ${social.hoverBg || "hover:bg-gray-100 dark:hover:bg-white/5"} transition-all duration-200 hover:-translate-y-0.5`}
                >
                  <Icon className="w-5 h-5 transition-transform duration-200 group-hover:scale-110" />
                  <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-md text-xs font-medium text-white bg-gray-900/90 dark:bg-gray-800/95 border border-white/10 shadow-lg backdrop-blur-sm whitespace-nowrap opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 z-30">
                    {social.name}
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-gray-900/90 dark:bg-gray-800/95 border-r border-b border-white/10" />
                  </span>
                </a>
              );
            })}
          </div>

          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Back to top"
            className="flex items-center gap-2 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded-lg"
          >
            <span>Back to top</span>
            <span className="p-1.5 rounded-lg border border-gray-200 dark:border-white/10 group-hover:border-gray-400 dark:group-hover:border-white/30 transition-colors">
              <ArrowUp className="w-4 h-4 transition-transform duration-200 group-hover:-translate-y-0.5" />
            </span>
          </button>
        </div>

        <div className="mt-8 pt-8 border-t border-gray-100 dark:border-white/5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-gray-400 dark:text-gray-500">
          <p suppressHydrationWarning>
            © {new Date().getFullYear()} {siteConfig.name}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-mono">
            <Link
              href="/#experience"
              className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >
              Experience
            </Link>
            <span className="opacity-40">•</span>
            <Link
              href="/#projects"
              className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >
              Projects
            </Link>
            <span className="opacity-40">•</span>
            <Link
              href="/#skills"
              className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >
              Skills
            </Link>
            <span className="opacity-40">•</span>
            <Link
              href="/blogs"
              className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >
              Blogs
            </Link>
            <span className="opacity-40">•</span>
            <Link
              href="/for-agents"
              className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >
              For AI Agents
            </Link>
            <span className="opacity-40">•</span>
            <Link
              href="/llms.txt"
              className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >
              /llms.txt
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
