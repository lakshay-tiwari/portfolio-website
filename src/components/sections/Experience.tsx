import { Reveal } from "@/components/motion/Reveal";
import { SectionHeading } from "@/components/layout/SectionHeading";
import { ExperienceItem } from "@/components/experience/ExperienceItem";
import { experiences } from "@/data/experience";

export function Experience() {
  if (experiences.length === 0) return null;

  return (
    <section id="experience" className="section-padding section-gradient-warm">
      <div className="section-container">
        <Reveal>
          <SectionHeading index="01" eyebrow="Where I've Worked" title="Professional Experience" />
        </Reveal>

        <Reveal delay={100}>
          <div className="w-full">
            {experiences.map((exp, i) => (
              <ExperienceItem
                key={`${exp.company}-${exp.role}`}
                experience={exp}
                isLast={i === experiences.length - 1}
              />
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
