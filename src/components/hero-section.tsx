import Image from "next/image";
import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CvPreview } from "@/components/cv-preview";
import { HeroAvatarScene } from "@/components/hero-avatar-scene";
import { IntroPlayer } from "@/components/intro/player";
import { SITE_CONFIG } from "@/data/portfolio";

export function HeroSection() {
  return (
    <section className="opening" aria-labelledby="hero-heading">
      <div className="intro-copy" data-hero-first-screen>
        <div className="intro-stage">
          {/* Minimal centered identity chip at top (replaces heavy navbar at y=0) */}
          <div className="intro-hero-inner">
            <div className="intro-top-id">
              <Image
                src="/logo.png"
                alt=""
                width={28}
                height={28}
                priority
                aria-hidden="true"
                className="size-7 rounded-full object-contain"
              />
              <span>{SITE_CONFIG.name}</span>
            </div>

            <h1 id="hero-heading">
              <span className="block text-foreground">
                Production systems,
              </span>
              <span className="block text-muted-foreground">
                built to ship and recover.
              </span>
            </h1>

            <p className="lead">
              <span className="block">
                {SITE_CONFIG.role} in {SITE_CONFIG.location}.
              </span>
              <span className="block">
                I build repeatable cloud environments, harden release pipelines,
                and trace production failures down to root cause.
              </span>
            </p>

            <div className="intro-buttons">
              <Button asChild size="lg" className="round-action">
                <a href="#work">
                  See my work <ArrowDown aria-hidden="true" />
                </a>
              </Button>
              <CvPreview
                triggerVariant="outline"
                className="round-action secondary-action"
              />
            </div>
          </div>

          {/* Centerpiece: Large heroic clay portrait + drifting DevOps whispers + handwritten signature + click-for-tip */}
          <div className="intro-orbit-wrap">
            <HeroAvatarScene />
          </div>
        </div>
      </div>
      <IntroPlayer />
    </section>
  );
}
