export type SiteConfig = {
  name: string;
  role: string;
  roles?: string[];
  tagline: string;
  bio: string;
  location: string;
  email: string;
  resumeUrl: string;
  profileImage: string;
  bannerImage: string;
  url: string;
};

export const siteConfig: SiteConfig = {
  name: "Lakshya Tiwari",
  role: "Software Engineer",
  roles: [
    "Software Engineer",
    "Full-Stack Developer",
    "AI Engineer",
  ],
  tagline: "Backend & AI systems that hold up in production.",
  bio: "I'm a Software Engineer specializing in full-stack development, backend engineering, and applied AI. Currently building backend services and RAG pipelines at Cognify Systems.",
  location: "Noida, India",
  email: "imlakshya.tiwari@gmail.com",
  resumeUrl: "https://drive.google.com/file/d/14PBzEtr_aviZRvhfyMJVmv70wgPul5lh/view?usp=drive_link",
  profileImage: "/images/profile_image.webp",
  bannerImage: "/images/banner-image.jpeg",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://lakshya-tiwari.dev").replace(/\/$/, ""),
};

