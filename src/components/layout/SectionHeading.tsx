import type { ReactNode } from "react";

type SectionHeadingProps = {
  title: string;
  /** Use "h1" when the heading is the page title (e.g. /blogs). */
  as?: "h1" | "h2";
  description?: ReactNode;
  className?: string;
};

/**
 * Shared section header: a tightly tracked display title with an optional
 * description. Every section uses it so headings stay consistent.
 */
export function SectionHeading({
  title,
  as: Tag = "h2",
  description,
  className = "",
}: SectionHeadingProps) {
  return (
    <div className={`mb-10 md:mb-14 ${className}`}>
      <Tag className="text-2xl md:text-4xl font-display font-semibold tracking-[-0.03em] leading-[1.1] text-gray-900 dark:text-white">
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
