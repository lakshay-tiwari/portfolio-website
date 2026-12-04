import type { Metadata } from "next";
import Link from "next/link";
import { Reveal } from "@/components/motion/Reveal";
import { BlogItem } from "@/components/blogs/BlogItem";
import { blogs } from "@/data/blogs";
import { siteConfig } from "@/data/site";

const BLOG_TITLE = "Technical Blog & AI Engineering Articles";
const BLOG_DESCRIPTION =
  "Technical articles by Lakshya Tiwari covering AI engineering, LLM memory architectures, backend systems, and modern full-stack web development.";

export const metadata: Metadata = {
  title: BLOG_TITLE,
  description: BLOG_DESCRIPTION,
  alternates: {
    canonical: `${siteConfig.url}/blogs`,
  },
  openGraph: {
    title: `${BLOG_TITLE} | ${siteConfig.name}`,
    description: BLOG_DESCRIPTION,
    url: `${siteConfig.url}/blogs`,
    siteName: siteConfig.name,
    type: "website",
    images: [
      {
        url: siteConfig.bannerImage,
        width: 1200,
        height: 675,
        alt: `${BLOG_TITLE} — ${siteConfig.name}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BLOG_TITLE} | ${siteConfig.name}`,
    description: BLOG_DESCRIPTION,
    creator: "@Lakshya_tiwari_",
    images: [siteConfig.bannerImage],
  },
};

export default function BlogsPage() {
  const blogSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${BLOG_TITLE} | ${siteConfig.name}`,
    description: BLOG_DESCRIPTION,
    url: `${siteConfig.url}/blogs`,
    author: {
      "@id": `${siteConfig.url}/#person`,
    },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: blogs.map((blog, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: blog.url,
        name: blog.title,
      })),
    },
  };

  return (
    <main id="main" className="pt-24 sm:pt-28 pb-16 md:pb-20 min-h-screen section-gradient-cool">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(blogSchema) }}
      />
      <div className="section-container">
        <div className="mb-6 flex items-center gap-2 text-xs font-mono text-gray-500 dark:text-gray-400">
          <Link href="/" className="hover:text-primary-500 transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-gray-900 dark:text-white font-medium">blogs</span>
        </div>
        <Reveal immediate>
          <div className="mb-10 md:mb-16">
            <span className="text-xs sm:text-sm font-mono font-semibold tracking-wider uppercase text-primary-600 dark:text-primary-400">
              Writing
            </span>
            <h1 className="mt-2 text-2xl md:text-4xl font-display font-bold text-gray-900 dark:text-white">
              Technical Blog
            </h1>
            <p className="mt-3 md:mt-4 text-sm sm:text-base text-gray-600 dark:text-gray-400 max-w-xl">
              Articles and engineering notes by Lakshya Tiwari on AI engineering, backend systems, and web development.
            </p>
          </div>
        </Reveal>

        {blogs.length === 0 ? (
          <Reveal>
            <div className="card-base p-12 text-center">
              <p className="text-gray-500 dark:text-gray-400">
                No blog posts yet. Check back soon!
              </p>
            </div>
          </Reveal>
        ) : (
          <div className="space-y-4 w-full">
            {blogs.map((blog, i) => (
              <Reveal key={blog.url} delay={i * 80}>
                <BlogItem blog={blog} />
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
