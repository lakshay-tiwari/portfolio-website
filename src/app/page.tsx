import type { Metadata } from "next";
import { GreetingIntro } from "@/components/layout/GreetingIntro";
import { Hero } from "@/components/sections/Hero";
import { CodingActivity } from "@/components/sections/CodingActivity";
import { Experience } from "@/components/sections/Experience";
import { Projects } from "@/components/sections/Projects";
import { Skills } from "@/components/sections/Skills";
import { Contact } from "@/components/sections/Contact";
import { siteConfig } from "@/data/site";
import { socialLinks } from "@/data/social";

const HOME_TITLE = "Lakshya Tiwari | Software Engineer";
const HOME_DESCRIPTION =
  "Lakshya Tiwari is a Software Engineer specializing in full-stack development, backend engineering, and applied AI. Explore projects, engineering experience, technical writing, and contact links.";

export const metadata: Metadata = {
  title: {
    absolute: HOME_TITLE,
  },
  description: HOME_DESCRIPTION,
  alternates: {
    canonical: siteConfig.url,
  },
  openGraph: {
    type: "profile",
    locale: "en_US",
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    firstName: "Lakshya",
    lastName: "Tiwari",
    username: "lakshay-tiwari",
    images: [
      {
        url: siteConfig.bannerImage,
        width: 1200,
        height: 675,
        alt: "Lakshya Tiwari — Software Engineer Portfolio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    creator: "@Lakshya_tiwari_",
    images: [siteConfig.bannerImage],
  },
};

export default function HomePage() {
  const sameAsProfiles = socialLinks
    .filter((s) => s.href.startsWith("http"))
    .map((s) => s.href);

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${siteConfig.url}/#person`,
        name: siteConfig.name,
        url: siteConfig.url,
        jobTitle: "Software Engineer",
        description: siteConfig.bio,
        image: `${siteConfig.url}${siteConfig.profileImage}`,
        email: `mailto:${siteConfig.email}`,
        address: {
          "@type": "PostalAddress",
          addressLocality: "Noida",
          addressCountry: "IN",
        },
        knowsAbout: [
          "Software Engineering",
          "Full-Stack Development",
          "Backend Engineering",
          "Applied AI",
          "Retrieval-Augmented Generation",
          "TypeScript",
          "Python",
          "Next.js",
          "Node.js",
          "FastAPI",
          "PostgreSQL",
          "Redis",
          "Docker",
        ],
        sameAs: sameAsProfiles,
      },
      {
        "@type": "WebSite",
        "@id": `${siteConfig.url}/#website`,
        url: siteConfig.url,
        name: siteConfig.name,
        alternateName: "Lakshya Tiwari Portfolio",
        description: HOME_DESCRIPTION,
        inLanguage: "en-US",
        publisher: {
          "@id": `${siteConfig.url}/#person`,
        },
      },
      {
        "@type": "ProfilePage",
        "@id": `${siteConfig.url}/#webpage`,
        url: siteConfig.url,
        name: HOME_TITLE,
        description: HOME_DESCRIPTION,
        inLanguage: "en-US",
        isPartOf: {
          "@id": `${siteConfig.url}/#website`,
        },
        about: {
          "@id": `${siteConfig.url}/#person`,
        },
        mainEntity: {
          "@id": `${siteConfig.url}/#person`,
        },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <GreetingIntro />
      <main>
        <Hero />
        <CodingActivity />
        <Experience />
        <Projects />
        <Skills />
        <Contact />
      </main>
    </>
  );
}
