import {
  ArrowDown,
  ChevronDown,
  Lightbulb,
  MapPin,
  Terminal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CvPreview } from "@/components/cv-preview";
import { HeroControlDeck } from "@/components/hero-control-deck";
import { IntroPlayer } from "@/components/intro/player";
import { SITE_CONFIG } from "@/data/portfolio";

export function HeroSection() {
  return (
    <section className="opening" aria-labelledby="hero-heading">
      <div className="intro-copy" data-hero-first-screen>
        <div className="grid w-full max-w-[1260px] grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-12">
          {/* Left Column: Commanding Editorial Typography & Quick Actions */}
          <div className="flex min-w-0 flex-col items-center text-center lg:items-start lg:text-left">
            <p className="place m-0! lg:mx-0!">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-[#2d684b] dark:bg-[#5cb886]"
              />
              <MapPin aria-hidden="true" size={14} />
              <span>{SITE_CONFIG.location}</span>
              <span aria-hidden="true" className="opacity-40">
                ·
              </span>
              <span>{SITE_CONFIG.role}</span>
            </p>

            <h1
              id="hero-heading"
              className="mt-5 mb-4 text-[clamp(2.4rem,4.6vw,4.35rem)]! leading-[1.04]! font-[700]! tracking-[-0.055em]! text-balance text-foreground"
            >
              Hi, I’m Shubarna.{" "}
              <span className="block">
                I keep production{" "}
                <em
                  className="font-normal italic text-primary"
                  style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                >
                  running.
                </em>
              </span>
            </h1>

            <p className="m-0 max-w-[50ch] text-base leading-relaxed text-muted-foreground sm:text-lg">
              I automate how code gets from a commit to live Linux servers—wired
              with security checks, clean rollbacks, and the logs to fix
              anything that breaks.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <Button asChild size="lg" className="round-action">
                <a href="#work">
                  What happens after a commit? <ArrowDown aria-hidden="true" />
                </a>
              </Button>
              <CvPreview
                triggerVariant="outline"
                className="round-action secondary-action"
              />
            </div>

            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
              <a
                href="#play"
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border-strong bg-card/85 px-4 py-1.5 text-sm font-semibold text-foreground shadow-xs backdrop-blur-sm transition-colors hover:border-primary hover:text-primary focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Terminal className="size-3.5 text-primary" aria-hidden="true" />
                <span>Debug an outage</span>
              </a>
              <a
                href="#notes"
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border-strong bg-card/85 px-4 py-1.5 text-sm font-semibold text-foreground shadow-xs backdrop-blur-sm transition-colors hover:border-primary hover:text-primary focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Lightbulb className="size-3.5 text-primary" aria-hidden="true" />
                <span>DevOps tips &amp; ideas</span>
              </a>
            </div>
          </div>

          {/* Right Column: Interactive Live Release & Recovery Deck */}
          <div className="flex w-full min-w-0 justify-center lg:justify-end">
            <HeroControlDeck />
          </div>
        </div>

        <a href="#intro-film-stage" className="hero-scroll-cue mt-2">
          <span>Scroll to explore</span>
          <span className="hero-scroll-cue-chevron" aria-hidden="true">
            <ChevronDown size={16} />
          </span>
        </a>
      </div>
      <IntroPlayer />
    </section>
  );
}
