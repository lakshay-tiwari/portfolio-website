import { ImageReveal } from "@/components/motion/ImageReveal";
import { ProjectLinks } from "./ProjectLinks";
import type { Project } from "@/data/projects";

type FeaturedProjectProps = {
  project: Project;
  index: number;
};

export function FeaturedProject({ project, index }: FeaturedProjectProps) {
  const isImageRight = project.layout === "image-right";

  return (
    <article className="grid md:grid-cols-5 gap-6 sm:gap-8 md:gap-10 items-center group/project">
      <div className={`md:col-span-2 ${isImageRight ? "md:order-2" : "md:order-1"}`}>
        <div className="relative aspect-[16/9] rounded-2xl overflow-hidden border border-gray-200/90 dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.05),0_16px_32px_-16px_rgba(15,23,42,0.18)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_24px_48px_-24px_rgba(0,0,0,0.8)] group-hover/project:shadow-[0_1px_2px_rgba(15,23,42,0.05),0_24px_48px_-20px_rgba(15,23,42,0.25)] dark:group-hover/project:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07),0_28px_56px_-24px_rgba(0,0,0,0.9)] transition-shadow duration-500 bg-gray-900/5 dark:bg-white/5">
          {project.image ? (
            <ImageReveal
              src={project.image}
              alt={`${project.title} (${project.technologies.slice(0, 3).join(", ")}) — Software project by Lakshya Tiwari`}
              className="w-full h-full"
              imageClassName="object-contain w-full h-full"
              sizes="(min-width: 768px) 320px, calc(100vw - 2rem)"
              delay={index * 100}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary-500/20 to-accent-500/20" />
          )}
        </div>
      </div>

      <div className={`md:col-span-3 ${isImageRight ? "md:order-1" : "md:order-2"}`}>
        <span className="eyebrow inline-block mb-3">
          Featured Project
        </span>
        <h3 className="text-xl md:text-3xl font-display font-semibold tracking-[-0.03em] text-gray-900 dark:text-white mb-3 md:mb-4">
          {project.title}
        </h3>
        <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 leading-relaxed mb-4 md:mb-6">
          {project.description}
        </p>
        <div className="flex flex-wrap gap-1.5 mb-5 md:mb-6">
          {project.technologies.map((tech) => (
            <span key={tech} className="tag">
              {tech}
            </span>
          ))}
        </div>
        <ProjectLinks project={project} />
      </div>
    </article>
  );
}
