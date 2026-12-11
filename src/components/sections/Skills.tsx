import { Reveal } from "@/components/motion/Reveal";
import { SectionHeading } from "@/components/layout/SectionHeading";
import { SkillCategory } from "@/components/skills/SkillCategory";
import { skillCategories } from "@/data/skills";

export function Skills() {
  if (skillCategories.length === 0) return null;

  return (
    <section id="skills" className="section-padding section-gradient-cool">
      <div className="section-container">
        <Reveal>
          <SectionHeading index="04" eyebrow="What I Use" title="Skills & Tools" />
        </Reveal>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
          {skillCategories.map((category, i) => (
            <Reveal key={category.name} delay={i * 80}>
              <SkillCategory category={category} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
