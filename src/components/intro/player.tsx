"use client";

import { memo, useEffect, useRef, useState, type PointerEvent } from "react";
import dynamic from "next/dynamic";
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  type MotionValue,
} from "motion/react";
import { cn } from "@/lib/utils";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { IncidentCard, IncidentPanel } from "./incident-panel";
import {
  HEADLINE_IN_OFFSET,
  useBeatHeadlineTravel,
  useClosingTravel,
  useOpeningHeadlineTravel,
  useOpeningTravel,
  useSignatureTravel,
} from "./card-travel";
import {
  beats,
  CLOSING_ENTER_END,
  CLOSING_ENTER_START,
  CLOSING_EXIT_END,
  CLOSING_EXIT_START,
  OPENING_COPY,
  OPENING_EXIT_END,
  OPENING_HOLD_END,
  SIGNATURE_END,
  SIGNATURE_START,
} from "./sequence";
import styles from "./player.module.css";

function TrayArtwork() {
  return (
    <div className={styles.posterArt} aria-hidden="true">
      <span className={styles.posterModule}>
        <span>
          <span className={styles.snapshotMark} />
        </span>
      </span>
    </div>
  );
}

const IntroScene = dynamic(() => import("./scene"), {
  ssr: false,
  loading: () => (
    <div className="intro-scene" data-webgl="fallback" aria-hidden="true">
      <div className={styles.trayFallback}>
        <TrayArtwork />
      </div>
    </div>
  ),
});

function splitAccent(title: string, accent: string) {
  const index = title.indexOf(accent);
  if (index === -1) return { before: title, accent: "", after: "" };
  return {
    before: title.slice(0, index),
    accent,
    after: title.slice(index + accent.length),
  };
}

const BeatHeading = memo(function BeatHeading({
  time,
  enterStart,
  start,
  end,
  title,
  accent,
  observation,
}: {
  time: MotionValue<number>;
  enterStart: number;
  start: number;
  end: number;
  title: string;
  accent: string;
  observation: string;
}) {
  const headlineTravel = useBeatHeadlineTravel(time, enterStart, start, end);
  const parts = splitAccent(title, accent);

  return (
    <motion.div className={styles.copyItem} style={headlineTravel}>
      <p className={styles.filmTitle}>
        {parts.before}
        <span>{parts.accent}</span>
        {parts.after}
      </p>
      <p className={styles.filmDetail}>{observation}</p>
    </motion.div>
  );
});

const FilmEnding = memo(function FilmEnding({ time }: { time: MotionValue<number> }) {
  const closingTravel = useClosingTravel(
    time,
    CLOSING_ENTER_START,
    CLOSING_ENTER_END,
    CLOSING_EXIT_START,
    CLOSING_EXIT_END,
  );
  const signatureTravel = useSignatureTravel(
    time,
    SIGNATURE_START,
    SIGNATURE_END,
  );

  return (
    <div className={styles.endingSlot}>
      <motion.div className={styles.endingBeat} style={closingTravel}>
        <p className={styles.filmTitle}>
          Fix the <span>cause.</span>
        </p>
      </motion.div>
      <motion.div className={styles.endingBeat} style={signatureTravel}>
        <p className={styles.filmTitle}>Shubarna Adhikari</p>
        <p className={styles.filmDetail}>DevOps Engineer &middot; Kathmandu, Nepal</p>
      </motion.div>
    </div>
  );
});

export type ChapterId = "intro" | "pipeline" | "server" | "messaging" | "database";

const CHAPTERS: readonly { id: ChapterId; label: string; target: number }[] = [
  { id: "intro", label: "Intro", target: OPENING_HOLD_END * 0.5 },
  { id: "pipeline", label: "Pipeline", target: (beats[0].start + beats[0].end) / 2 },
  { id: "server", label: "Server", target: (beats[1].start + beats[1].end) / 2 },
  { id: "messaging", label: "Messaging", target: (beats[2].start + beats[2].end) / 2 },
  { id: "database", label: "Database", target: (beats[3].start + beats[3].end) / 2 },
];

function getActiveChapter(progress: number): ChapterId | null {
  if (progress < beats[0].enterStart + HEADLINE_IN_OFFSET) return "intro";
  if (progress < beats[1].enterStart + HEADLINE_IN_OFFSET) return "pipeline";
  if (progress < beats[2].enterStart + HEADLINE_IN_OFFSET) return "server";
  if (progress < beats[3].enterStart + HEADLINE_IN_OFFSET) return "messaging";
  if (progress < CLOSING_ENTER_START) return "database";
  return null;
}

export function IntroPlayer() {
  const runwayRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const [activeChapter, setActiveChapter] = useState<ChapterId | null>("intro");
  const activeChapterRef = useRef<ChapterId | null>("intro");

  const { scrollYProgress } = useScroll({
    target: runwayRef,
    offset: ["start start", "end end"],
  });

  const rawPointerX = useMotionValue(0);
  const rawPointerY = useMotionValue(0);
  const pointerX = useSpring(rawPointerX, { stiffness: 140, damping: 22 });
  const pointerY = useSpring(rawPointerY, { stiffness: 140, damping: 22 });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const next = getActiveChapter(latest);
    if (activeChapterRef.current === next) return;
    activeChapterRef.current = next;
    setActiveChapter((prev) => (prev === next ? prev : next));
  });

  useEffect(() => {
    if (reduced) {
      rawPointerX.set(0);
      rawPointerY.set(0);
    }
  }, [reduced, rawPointerX, rawPointerY]);

  function handleStagePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (reduced || event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    const clampedX = Math.max(-1, Math.min(1, nx));
    const clampedY = Math.max(-1, Math.min(1, ny));
    if (Math.abs(rawPointerX.get() - clampedX) > 1e-4) {
      rawPointerX.set(clampedX);
    }
    if (Math.abs(rawPointerY.get() - clampedY) > 1e-4) {
      rawPointerY.set(clampedY);
    }
  }

  function handleStagePointerLeave() {
    rawPointerX.set(0);
    rawPointerY.set(0);
  }

  function scrollToChapter(targetProgress: number) {
    const runway = runwayRef.current;
    if (!runway) return;
    const rect = runway.getBoundingClientRect();
    const runwayTop = rect.top + window.scrollY;
    const travelDistance = Math.max(0, rect.height - window.innerHeight);
    window.scrollTo({
      top: runwayTop + targetProgress * travelDistance,
      behavior: reduced ? "auto" : "smooth",
    });
  }

  const openingVisual = useOpeningTravel(
    scrollYProgress,
    OPENING_HOLD_END,
    OPENING_EXIT_END,
  );
  const openingHeadline = useOpeningHeadlineTravel(
    scrollYProgress,
    OPENING_HOLD_END,
  );
  const openingParts = splitAccent(OPENING_COPY.title, OPENING_COPY.accent);

  return (
    <div
      className={cn(styles.runway, reduced && styles.reducedRunway)}
      ref={runwayRef}
      data-reduced={reduced ? "true" : "false"}
    >
      <div className={styles.stickyFrame}>
        <figure
          className={styles.player}
          aria-label="DevOps incident walkthroughs"
        >
          <div
            className={styles.stage}
            id="intro-film-stage"
            onPointerMove={handleStagePointerMove}
            onPointerLeave={handleStagePointerLeave}
          >
            <div className={styles.background} aria-hidden="true" />
            {reduced ? (
              <div className={styles.storyboard}>
                <div className={styles.storyboardIntro}>
                  <div className={styles.storyboardIntroCopy}>
                    <h2 className={styles.filmTitle}>
                      {openingParts.before}
                      <span>{openingParts.accent}</span>
                      {openingParts.after}
                    </h2>
                    <p className={styles.filmDetail}>{OPENING_COPY.observation}</p>
                  </div>
                  <div className={styles.storyboardTray}>
                    <TrayArtwork />
                  </div>
                </div>

                <div className={styles.storyboardGrid}>
                  {beats.map((beat) => {
                    const parts = splitAccent(beat.title, beat.accent);
                    return (
                      <div key={beat.start} className={styles.storyboardItem}>
                        <div className={styles.storyboardHeader}>
                          <h2 className={styles.storyboardHeading}>
                            {parts.before}
                            <span>{parts.accent}</span>
                            {parts.after}
                          </h2>
                          <p className={styles.storyboardObservation}>
                            {beat.observation}
                          </p>
                        </div>
                        <IncidentCard incident={beat.incident} focusableRows />
                      </div>
                    );
                  })}
                </div>

                <div className={styles.storyboardEnding}>
                  <p className={styles.filmTitle}>
                    Fix the <span>cause.</span>
                  </p>
                  <p className={styles.filmDetail}>
                    Shubarna Adhikari &mdash; DevOps Engineer &middot; Kathmandu, Nepal
                  </p>
                </div>
              </div>
            ) : (
              <div className={styles.stageFrame} aria-hidden="true">
                <div className={styles.copySlot}>
                  <motion.div className={styles.copyItem} style={openingHeadline}>
                    <p className={styles.filmTitle}>
                      {openingParts.before}
                      <span>{openingParts.accent}</span>
                      {openingParts.after}
                    </p>
                    <p className={styles.filmDetail}>{OPENING_COPY.observation}</p>
                  </motion.div>

                  {beats.map((beat) => (
                    <BeatHeading
                      key={beat.start}
                      time={scrollYProgress}
                      enterStart={beat.enterStart}
                      start={beat.start}
                      end={beat.end}
                      title={beat.title}
                      accent={beat.accent}
                      observation={beat.observation}
                    />
                  ))}
                </div>

                <div className={styles.visualSlot}>
                  <motion.div className={styles.visualItem} style={openingVisual}>
                    <IntroScene
                      time={scrollYProgress}
                      pointerX={pointerX}
                      pointerY={pointerY}
                      fallback={<TrayArtwork />}
                    />
                  </motion.div>

                  {beats.map((beat) => (
                    <IncidentPanel
                      key={beat.start}
                      incident={beat.incident}
                      enterStart={beat.enterStart}
                      start={beat.start}
                      end={beat.end}
                      exitEnd={beat.exitEnd}
                      time={scrollYProgress}
                      pointerX={pointerX}
                      pointerY={pointerY}
                    />
                  ))}
                </div>

                <FilmEnding time={scrollYProgress} />
              </div>
            )}
          </div>
          {!reduced && (
            <figcaption className="sr-only">
              Scroll-driven walkthrough of four DevOps incidents. Duplicate job
              assignments delayed pipeline jobs. A routing change cut access to
              servers. Packet loss disrupted a messaging app. Production database
              data was restored from a six-hour-old snapshot. Shubarna Adhikari
              is a DevOps Engineer in Kathmandu, Nepal.
            </figcaption>
          )}
        </figure>
        <div className={styles.bottomRail}>
          {!reduced && (
            <nav className={styles.chapterStepper} aria-label="Intro chapters">
              {CHAPTERS.map((chapter) => {
                const active = activeChapter === chapter.id;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    className={cn(
                      styles.chapterButton,
                      active && styles.chapterButtonActive,
                    )}
                    aria-current={active ? "step" : undefined}
                    onClick={() => {
                      scrollToChapter(chapter.target);
                    }}
                  >
                    {chapter.label}
                  </button>
                );
              })}
            </nav>
          )}
          <a href="#work" className={styles.skipIntro}>
            Skip intro
          </a>
        </div>
      </div>
    </div>
  );
}
