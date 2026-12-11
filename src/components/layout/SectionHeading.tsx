import type { ReactNode } from "react";

type SectionHeadingProps = {
  /** Two-digit section number, e.g. "01". Omit for standalone pages. */
  index?: string;
  eyebrow: string;
  title: string;
  /** Use "h1" when the heading is the page title (e.g. /blogs). */
  as?: "h1" | "h2";
  description?: ReactNode;
  className?: string;
};

/**
 * Shared section header: a numbered mono eyebrow that runs into a hairline
 * rule, then a tightly tracked display title. Keeping every section on this
 * one component is what makes the page read as a single designed system.
 */
export function SectionHeading({
  index,
  eyebrow,
  title,
  as: Tag = "h2",
  description,
  className = "",
}: SectionHeadingProps) {
  return (
    <div className={`mb-10 md:mb-14 ${className}`}>
      <div className="eyebrow flex items-center gap-3">
        {index && (
          <>
            <span className="tabular-nums">{index}</span>
            <span aria-hidden="true" className="h-px w-5 bg-primary-500/50" />
          </>
        )}
        <span>{eyebrow}</span>
        <span
          aria-hidden="true"
          className="h-px flex-1 bg-gradient-to-r from-gray-200 via-gray-200/60 to-transparent dark:from-white/10 dark:via-white/5"
        />
      </div>
      <Tag className="mt-3 md:mt-4 text-2xl md:text-4xl font-display font-semibold tracking-[-0.03em] leading-[1.1] text-gray-900 dark:text-white">
        {title}
      </Tag>
      {description && (
        <p className="mt-3 md:mt-4 text-sm sm:text-base text-gray-600 dark:text-gray-400 max-w-xl leading-relaxed">
          {description}
        </p>
      )}
    </div>
  );
}
