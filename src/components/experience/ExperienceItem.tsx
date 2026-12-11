import Image from "next/image";
import type { Experience } from "@/data/experience";
import { Briefcase, MapPin } from "lucide-react";

type ExperienceItemProps = {
  experience: Experience;
  isLast: boolean;
};

/**
 * Organisation logo rendered as the timeline node.
 *
 * The tile uses the same near-black (#101010) as the company artwork so logos
 * with an opaque dark background blend edge-to-edge, and transparent logos sit
 * on a consistent surface in both light and dark themes. It is decorative —
 * the company name is always rendered as text next to it.
 */
function ExperienceLogo({ experience }: { experience: Experience }) {
  const Icon = experience.icon ?? Briefcase;

  return (
    <div
      aria-hidden="true"
      className="absolute left-0 top-0 z-10 flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-xl overflow-hidden bg-[#101010] ring-1 ring-gray-200 dark:ring-white/10 shadow-sm transition-all duration-300 group-hover:ring-primary-500/60 group-hover:shadow-[0_0_24px_-4px_rgba(16,185,129,0.45)] motion-safe:group-hover:scale-105"
    >
      {experience.logo ? (
        <Image
          src={experience.logo}
          alt=""
          width={48}
          height={48}
          className="w-full h-full object-cover select-none pointer-events-none"
        />
      ) : (
        <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-primary-400" strokeWidth={1.75} />
      )}
    </div>
  );
}

export function ExperienceItem({ experience, isLast }: ExperienceItemProps) {
  return (
    <div className="relative pl-16 sm:pl-20 pb-10 sm:pb-12 last:pb-0 group">
      <ExperienceLogo experience={experience} />
      {!isLast && (
        <div className="absolute left-[21px] sm:left-[23px] top-[52px] sm:top-14 bottom-1 w-0.5 bg-gradient-to-b from-primary-500/40 to-transparent" />
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-base sm:text-lg font-display font-semibold text-gray-900 dark:text-white">
            {experience.role}
          </h3>
          <span className="text-xs sm:text-sm font-mono text-gray-500 dark:text-gray-400">
            {experience.duration}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-primary-600 dark:text-primary-400 font-medium">
            {experience.company}
          </span>
          {experience.location && (
            <span className="flex items-center gap-1 text-sm text-gray-400 dark:text-gray-500">
              <MapPin className="w-3.5 h-3.5" />
              {experience.location}
            </span>
          )}
        </div>
        {experience.responsibilities && experience.responsibilities.length > 0 ? (
          <ul className="space-y-1.5 pt-2 max-w-2xl text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
            {experience.responsibilities.map((resp, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-primary-500 font-bold mt-1 text-xs shrink-0">•</span>
                <span className="break-words">{resp}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed pt-2 max-w-2xl">
            {experience.description}
          </p>
        )}
        <div className="flex flex-wrap gap-1.5 pt-2">
          {experience.technologies.map((tech) => (
            <span
              key={tech}
              className="px-2.5 py-1 text-xs font-medium rounded-md bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-400"
            >
              {tech}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
