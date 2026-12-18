"use client";

import { ArrowDown, ChevronDown, MapPin } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { CvPreview } from "@/components/cv-preview";
import { IntroPlayer } from "@/components/intro/player";
import { SITE_CONFIG } from "@/data/portfolio";
import { EASE_OUT } from "@/lib/motion-tokens";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

export function HeroSection() {
  const reduced = usePrefersReducedMotion();

  const itemMotion = (delay: number) =>
    reduced
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.52, delay, ease: EASE_OUT },
        };

  return (
    <section className="opening" aria-labelledby="hero-heading">
      <div className="intro-copy">
        <div className="intro-hero-inner">
          <motion.p className="place" {...itemMotion(0.04)}>
            <MapPin aria-hidden="true" size={15} />
            {SITE_CONFIG.location}
          </motion.p>
          <motion.h1 id="hero-heading" {...itemMotion(0.12)}>
            {SITE_CONFIG.heroHeading}
          </motion.h1>
          <motion.p className="lead" {...itemMotion(0.22)}>
            {SITE_CONFIG.heroIntro}
          </motion.p>
          <motion.div className="intro-buttons" {...itemMotion(0.32)}>
            <Button asChild size="lg" className="round-action">
              <a href="#work">
                See my work <ArrowDown aria-hidden="true" />
              </a>
            </Button>
            <CvPreview triggerVariant="outline" className="round-action secondary-action" />
          </motion.div>
        </div>

        <motion.a
          href="#intro-film-stage"
          className="hero-scroll-cue"
          {...itemMotion(0.45)}
        >
          <span>Scroll to explore</span>
          <motion.span
            aria-hidden="true"
            {...(reduced
              ? {}
              : {
                  animate: { y: [0, 5, 0] },
                  transition: {
                    duration: 1.8,
                    repeat: Infinity,
                    ease: "easeInOut",
                  },
                })}
          >
            <ChevronDown size={16} />
          </motion.span>
        </motion.a>
      </div>
      <IntroPlayer />
    </section>
  );
}
