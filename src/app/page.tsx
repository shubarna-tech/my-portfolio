import {
  ABOUT_NARRATIVE,
  CURRENT_EXPERIENCE,
  SITE_CONFIG,
} from "@/data/portfolio";
import { HeroSection } from "@/components/hero-section";
import { InvestigationScroll } from "@/components/investigation-scroll";
import { WorkStories } from "@/components/work-stories";
import { AboutWorkspace } from "@/components/about-workspace";
import { ToolkitSection } from "@/components/toolkit-section";
import { CommandGameSection } from "@/components/command-game-section";
import { DevOpsNotesSection } from "@/components/devops-notes-section";
import { TestimonialsSection } from "@/components/testimonials";
import { FunFactsSection } from "@/components/fun-facts";
import { ContactSection } from "@/components/contact-section";

export default function HomePage() {
  return (
    <>
      <HeroSection />

      <section id="work" aria-label="Selected work" tabIndex={-1} className="scroll-mt-24 outline-none">
        <InvestigationScroll />
        <WorkStories />
      </section>

      <section id="about" aria-labelledby="about-title" tabIndex={-1} className="scroll-mt-24 outline-none">
        <div className="content-width py-0!">
          <div className="about-band">
            <div className="grid grid-cols-1 items-start gap-[clamp(32px,5vw,72px)] min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
              <div className="flex flex-col gap-4">
                <p className="m-0 font-mono text-xs font-semibold uppercase tracking-wider text-accent-foreground">
                  About &amp; background
                </p>
                <h2 id="about-title" className="m-0 text-balance">
                  Why I chose <em>DevOps.</em>
                </h2>
                <p className="prose-measure m-0 text-base leading-relaxed text-pretty text-foreground sm:text-lg">
                  {ABOUT_NARRATIVE}
                </p>
              </div>

              <div>
                <section id="experience" aria-labelledby="experience-title" className="scroll-mt-24">
                  <h3
                    id="experience-title"
                    className="m-0 font-mono text-xs font-semibold uppercase tracking-wider text-accent-foreground"
                  >
                    Experience
                  </h3>
                  <div className="mt-4 border-l-2 border-primary pl-4 sm:pl-5">
                    <h4 className="m-0 text-xl font-semibold text-foreground sm:text-2xl">
                      {CURRENT_EXPERIENCE.role}
                    </h4>
                    <p className="prose-measure mt-2 mb-0 text-sm leading-relaxed text-pretty text-muted-foreground sm:text-base">
                      {CURRENT_EXPERIENCE.summary}
                    </p>
                  </div>
                </section>

                <section aria-labelledby="education-title" className="mt-6 border-t border-border pt-5">
                  <h3
                    id="education-title"
                    className="m-0 font-mono text-xs font-semibold uppercase tracking-wider text-accent-foreground"
                  >
                    Education
                  </h3>
                  <h4 className="mt-2.5 mb-1 text-base font-semibold text-balance text-foreground sm:text-[1.0625rem]">
                    {SITE_CONFIG.education.degree}
                  </h4>
                  <p className="m-0 text-sm text-pretty text-muted-foreground sm:text-base">
                    {SITE_CONFIG.education.institution} · {SITE_CONFIG.location}
                  </p>
                </section>
              </div>
            </div>

            <section
              className="mt-12 border-t border-border pt-10 sm:mt-14 sm:pt-14"
              aria-labelledby="production-work-title"
            >
              <h3
                id="production-work-title"
                className="m-0 text-2xl font-semibold text-foreground sm:text-3xl"
              >
                Problems I work on
              </h3>
              <AboutWorkspace />
            </section>
          </div>
        </div>
      </section>

      <ToolkitSection />
      <CommandGameSection />
      <DevOpsNotesSection />
      <TestimonialsSection />
      <FunFactsSection />
      <ContactSection />
    </>
  );
}
