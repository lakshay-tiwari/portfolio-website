import { GitPullRequest, type LucideIcon } from "lucide-react";

export type Experience = {
  company: string;
  role: string;
  duration: string;
  location?: string;
  description: string;
  responsibilities?: string[];
  technologies: string[];
  /** Square organisation logo served from /public (rendered inside a themed tile). */
  logo?: string;
  /** Icon component used when there is no organisation logo (e.g. open-source work). */
  icon?: LucideIcon;
};

export const experiences: Experience[] = [
  {
    company: "Cognify Systems",
    role: "Full Stack AI Engineer Intern",
    duration: "August 2026 - Present",
    location: "Remote",
    logo: "/images/experience/cognify-systems.webp",
    description:
      "Developing Node.js backend services and Redis-backed distributed workflows, building RAG ingestion and retrieval pipelines with MCP servers, and maintaining shared packages in a Turborepo monorepo.",
    responsibilities: [
      "Developed Node.js backend services and distributed workflows with Redis-backed worker queues, moving long-running jobs off the request path, and containerized them with Docker for consistent deployments.",
      "Collaborated with the team on MCP servers and 4 RAG strategies (Naive, Adaptive, CRAG, Hybrid), building ingestion and retrieval pipelines for LLM-powered workflows.",
      "Created shared packages and a modular architecture in a Turborepo monorepo, enabling code reuse and consistent tooling across apps.",
    ],
    technologies: [
      "Node.js",
      "TypeScript",
      "Redis",
      "Docker",
      "Turborepo",
      "MCP",
      "RAG",
      "LLMs",
    ],
  },
  {
    company: "validator.js, Tridactyl",
    role: "Open Source Contributor",
    duration: "November 2026 - Present",
    icon: GitPullRequest,
    description:
      "Contributing fixes and features to open-source projects, including RFC 3339 leap-second validation in validator.js and configurable completion tab symbols in Tridactyl.",
    responsibilities: [
      "Authored validator.js PR #2987 for issue #2863, restricting isRFC3339 leap seconds (:60) to 23:59 UTC per RFC 3339 and adding 17 new test cases.",
      "Submitted Tridactyl PR #5580 for issue #4626, making tab symbols configurable in 4 completion types; diagnosed issue #3859 (open since 2021) as fixed and briefed the maintainer, who closed it.",
    ],
    technologies: ["JavaScript", "TypeScript", "Open Source", "Testing", "Git"],
  },
  {
    company: "Airdawg Labs (Caudal AI)",
    role: "AI Systems Evaluation Intern",
    duration: "July 2026 - August 2026",
    location: "Remote",
    logo: "/images/experience/airdawg-labs.webp",
    description:
      "Engineered hard-difficulty evaluation tasks to benchmark frontier LLM coding agents, calibrated to a <20% pass rate, with tamper-evident state sealing and crash-recovery logic in sandboxed environments.",
    responsibilities: [
      "Engineered 25+ hard-difficulty evaluation tasks across 9+ programming languages, spanning machine learning, systems administration, and game logic, to benchmark frontier LLM coding agents.",
      "Calibrated tasks to a <20% pass rate on frontier models, validated with GPT-5 and Claude Opus 4.8 over 5+ independent trials each, while keeping 100% Oracle correctness and 0% NOP-baseline success.",
      "Implemented and tested SHA-256 state sealing and idempotent crash-recovery logic in sandboxed environments, making tampering detectable and letting interrupted runs resume safely.",
    ],
    technologies: [
      "LLM Evaluation",
      "Coding Agents",
      "Benchmark Design",
      "Sandboxed Environments",
      "SHA-256",
    ],
  },
  // Not listed on the current resume — kept here for easy restoration.
  // {
  //   company: "Freelancer",
  //   role: "Software Engineer",
  //   duration: "January 2026 - Present",
  //   location: "Remote",
  //   description:
  //     "Building responsive websites and full-stack web applications using Next.js, React, and modern web technologies. Developing backend APIs and integrating databases to deliver functional, maintainable web solutions for freelance projects.",
  //   responsibilities: [
  //     "Building responsive websites and full-stack web applications using Next.js, React, and modern web technologies.",
  //     "Developing backend APIs and integrating databases to deliver functional, maintainable web solutions for freelance projects.",
  //   ],
  //   technologies: ["Next.js", "React", "Express.js", "Prisma", "PostgreSQL", "Tailwind CSS"],
  // },
  // {
  //   company: "Stripe",
  //   role: "Full-Stack Engineer",
  //   duration: "2019 — 2021",
  //   location: "San Francisco, CA",
  //   description:
  //     "Built internal tooling for the payments reliability team. Created dashboards for monitoring payment failures across 47 processors. Automated incident response workflows, reducing MTTR by 40%.",
  //   technologies: ["Ruby", "React", "GraphQL", "PostgreSQL", "AWS"],
  // },
  // {
  //   company: "Personal",
  //   role: "Freelance Developer",
  //   duration: "2017 — 2019",
  //   location: "Remote",
  //   description:
  //     "Delivered 30+ web applications for startups and small businesses. Specialized in React frontends, Node.js APIs, and Stripe integrations. Maintained a 100% client satisfaction rate.",
  //   technologies: ["React", "Node.js", "Express", "MongoDB", "Stripe"],
  // },
];
