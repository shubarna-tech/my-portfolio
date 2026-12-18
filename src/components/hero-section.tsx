import { ArrowDown, ChevronDown, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CvPreview } from "@/components/cv-preview";
import { IntroPlayer } from "@/components/intro/player";
import { SITE_CONFIG } from "@/data/portfolio";

export function HeroSection() {
  return (
    <section className="opening" aria-labelledby="hero-heading">
      <div className="intro-copy">
        <div className="intro-hero-inner">
          <p className="place">
            <MapPin aria-hidden="true" size={15} />
            {SITE_CONFIG.location}
          </p>
          <h1 id="hero-heading">{SITE_CONFIG.heroHeading}</h1>
          <p className="lead">{SITE_CONFIG.heroIntro}</p>
          <div className="intro-buttons">
            <Button asChild size="lg" className="round-action">
              <a href="#work">
                See my work <ArrowDown aria-hidden="true" />
              </a>
            </Button>
            <CvPreview triggerVariant="outline" className="round-action secondary-action" />
          </div>
        </div>

        <a href="#intro-film-stage" className="hero-scroll-cue">
          <span>Scroll to explore</span>
          <span aria-hidden="true" className="hero-scroll-cue-chevron">
            <ChevronDown size={16} />
          </span>
        </a>
      </div>
      <IntroPlayer />
    </section>
  );
}
