"use client";

import { useRef, useState } from "react";
import { Maximize2 } from "lucide-react";
import { ImageReveal } from "@/components/motion/ImageReveal";
import { ImageViewerModal } from "@/components/ui/ImageViewerModal";

type ProjectPreviewProps = {
  src: string;
  alt: string;
  title: string;
  delay?: number;
};

/**
 * Project screenshot thumbnail that opens full screen on click (or Enter/Space),
 * reusing the same lightbox as the hero avatar.
 */
export function ProjectPreview({ src, alt, title, delay = 0 }: ProjectPreviewProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={`View ${title} screenshot full screen`}
        className="group/preview relative block w-full h-full cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 focus-visible:ring-inset rounded-2xl"
      >
        <ImageReveal
          src={src}
          alt={alt}
          className="w-full h-full"
          imageClassName="object-contain w-full h-full transition-transform duration-500 ease-out motion-safe:group-hover/preview:scale-[1.03]"
          sizes="(min-width: 768px) 320px, calc(100vw - 2rem)"
          delay={delay}
        />

        {/* Hover / focus hint */}
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 group-hover/preview:bg-black/35 group-focus-visible/preview:bg-black/35 transition-colors duration-300">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/70 border border-white/15 backdrop-blur-md text-xs font-medium text-white shadow-lg opacity-0 translate-y-1 group-hover/preview:opacity-100 group-hover/preview:translate-y-0 group-focus-visible/preview:opacity-100 group-focus-visible/preview:translate-y-0 transition-all duration-300">
            <Maximize2 className="w-3.5 h-3.5" />
            View full screen
          </span>
        </span>
      </button>

      <ImageViewerModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        src={src}
        alt={alt}
        title={title}
        triggerRef={triggerRef}
      />
    </>
  );
}
