"use client";

import Image from "next/image";
import { useCallback, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import {
  useMotionValueEvent,
  useScroll,
  useTransform,
} from "motion/react";

const TIMELINE_END_SECONDS = 4.4;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeToMotionPreference(onChange: () => void) {
  const media = window.matchMedia(REDUCED_MOTION);
  media.addEventListener("change", onChange);
  return () => { media.removeEventListener("change", onChange); };
}

function readMotionPreference() {
  return window.matchMedia(REDUCED_MOTION).matches;
}

function serverMotionPreference() {
  return false;
}

interface EmbeddedSvgRoot extends Element {
  pauseAnimations: () => void;
  setCurrentTime: (seconds: number) => void;
  getCurrentTime: () => number;
  animationsPaused: () => boolean;
}

function isEmbeddedSvgRoot(el: Element | null | undefined): el is EmbeddedSvgRoot {
  if (!el) return false;
  if (el.namespaceURI !== "http://www.w3.org/2000/svg") return false;
  if (el.localName.toLowerCase() !== "svg") return false;
  const candidate = el as unknown as Partial<EmbeddedSvgRoot>;
  return (
    typeof candidate.pauseAnimations === "function" &&
    typeof candidate.setCurrentTime === "function"
  );
}

interface HeroClayScrollProps {
  /** Scroll container ref (the Hero section) so the 4.4s timeline completes before leaving view */
  scrollTargetRef: RefObject<HTMLElement | null>;
}

export function HeroClayScroll({ scrollTargetRef }: HeroClayScrollProps) {
  const objectRef = useRef<HTMLObjectElement>(null);
  const svgRef = useRef<EmbeddedSvgRoot | null>(null);
  const [svgFailed, setSvgFailed] = useState(false);
  const prefersReducedMotion = useSyncExternalStore(
    subscribeToMotionPreference,
    readMotionPreference,
    serverMotionPreference
  );
  const { scrollYProgress } = useScroll({
    target: scrollTargetRef,
    offset: ["start 65%", "end 20%"],
  });

  // Complete the full 4.4s sequence before the hero illustration leaves view
  const timelineSeconds = useTransform(
    scrollYProgress,
    [0.08, 0.87],
    [0.08, TIMELINE_END_SECONDS],
    { clamp: true }
  );

  const syncSvgToTime = useCallback((seconds: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    try {
      svg.pauseAnimations();
      svg.setCurrentTime(Math.max(0, Math.min(TIMELINE_END_SECONDS, seconds)));
    } catch {
      // Ignore if embedded SVG document is detaching
    }
  }, []);

  const attachSvg = useCallback((): boolean => {
    const obj = objectRef.current;
    if (!obj) return false;
    const docEl = obj.contentDocument?.documentElement;
    if (!isEmbeddedSvgRoot(docEl)) return false;

    svgRef.current = docEl;
    syncSvgToTime(timelineSeconds.get());
    return true;
  }, [syncSvgToTime, timelineSeconds]);

  useMotionValueEvent(timelineSeconds, "change", (latest) => {
    if (!prefersReducedMotion && !svgFailed && svgRef.current) syncSvgToTime(latest);
  });

  if (prefersReducedMotion || svgFailed) {
    return (
      <figure className="m-0 w-full">
        <Image
          src="/devops-hero.webp"
          width={1402}
          height={1122}
          loading="lazy"
          alt="Claymorphic DevOps illustration of an ivory server connected by cable to a blue release package with a check mark."
          className="block h-auto w-full select-none"
        />
      </figure>
    );
  }

  return (
    <figure className="m-0 aspect-[1402/1122] w-full">
      <object
        ref={node => {
          objectRef.current = node;
          if (node) attachSvg();
          else svgRef.current = null;
        }}
        type="image/svg+xml"
        data="/devops-hero-animated.svg"
        onLoad={() => {
          if (!attachSvg()) {
            setSvgFailed(true);
          }
        }}
        onError={() => {
          setSvgFailed(true);
        }}
        aria-label="Scroll-driven claymorphic illustration: a cloud server checks three services, sends a signal through a cable, and illuminates the check mark on a blue release package."
        className="pointer-events-none block aspect-[1402/1122] w-full select-none"
      />
    </figure>
  );
}
