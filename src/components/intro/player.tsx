"use client";

import { memo, useEffect, useRef, type PointerEvent } from "react";
import dynamic from "next/dynamic";
import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { cn } from "@/lib/utils";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { IncidentCard, IncidentPanel } from "./incident-panel";
import {
  useCardTravel,
  useClosingTravel,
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
  exitEnd,
  title,
  accent,
  observation,
}: {
  time: MotionValue<number>;
  enterStart: number;
  start: number;
  end: number;
  exitEnd: number;
  title: string;
  accent: string;
  observation: string;
}) {
  const headlineTravel = useCardTravel(time, enterStart, start, end, exitEnd);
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

export function IntroPlayer() {
  const runwayRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const stageRectRef = useRef<{ left: number; top: number; width: number; height: number } | null>(null);
  const reduced = usePrefersReducedMotion();

  const { scrollYProgress } = useScroll({
    target: runwayRef,
    offset: ["start start", "end end"],
  });

  const rawPointerX = useMotionValue(0);
  const rawPointerY = useMotionValue(0);
  const pointerX = useSpring(rawPointerX, { stiffness: 140, damping: 22 });
  const pointerY = useSpring(rawPointerY, { stiffness: 140, damping: 22 });

  useEffect(() => {
    if (reduced) {
      rawPointerX.set(0);
      rawPointerY.set(0);
    }
  }, [reduced, rawPointerX, rawPointerY]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const syncRect = () => {
      const r = el.getBoundingClientRect();
      stageRectRef.current = { left: r.left, top: r.top, width: r.width, height: r.height };
    };
    syncRect();
    const ro = new ResizeObserver(syncRect);
    ro.observe(el);
    window.addEventListener("resize", syncRect, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", syncRect);
    };
  }, []);

  function handleStagePointerEnter(event: PointerEvent<HTMLDivElement>) {
    if (reduced || event.pointerType === "touch") return;
    const r = event.currentTarget.getBoundingClientRect();
    stageRectRef.current = { left: r.left, top: r.top, width: r.width, height: r.height };
  }

  function handleStagePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (reduced || event.pointerType === "touch") return;
    const rect = stageRectRef.current;
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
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

  const openingVisual = useOpeningTravel(
    scrollYProgress,
    OPENING_HOLD_END,
    OPENING_EXIT_END,
  );
  const openingVisibility = useTransform(openingVisual.opacity, (value) =>
    value <= 0.001 ? "hidden" : "visible",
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
            ref={stageRef}
            className={styles.stage}
            id="intro-film-stage"
            onPointerEnter={handleStagePointerEnter}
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
                  <motion.div
                    className={styles.copyItem}
                    style={{ ...openingVisual, visibility: openingVisibility }}
                  >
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
                      exitEnd={beat.exitEnd}
                      title={beat.title}
                      accent={beat.accent}
                      observation={beat.observation}
                    />
                  ))}
                </div>

                <div className={styles.visualSlot}>
                  <motion.div
                    className={styles.visualItem}
                    style={{ ...openingVisual, visibility: openingVisibility }}
                  >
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
      </div>
    </div>
  );
}
