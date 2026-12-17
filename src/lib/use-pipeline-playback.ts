"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

export interface UsePipelinePlaybackOptions {
  /** Whether the stage container is currently visible in the viewport. */
  inView: boolean;
  /** User OS preference from usePrefersReducedMotion(). */
  reducedMotion: boolean;
  /** Full loop duration in milliseconds (default: 4800). */
  cycleMs?: number | undefined;
  /** Initial normalized progress in [0, 1] when motion is enabled (default: 0). */
  initialProgress?: number | undefined;
  /** Deterministic resting progress in [0, 1] when reducedMotion is true and user has not interacted (default: initialProgress). */
  reducedMotionProgress?: number | undefined;
  /** Optional ceiling in [0, 1] where playback halts instead of wrapping (e.g. 0.58 for Trivy CVE). */
  stopAt?: number | null | undefined;
  /** Optional discrete step count derived from progress (e.g. 7 for VPS hosts). */
  stepCount?: number | undefined;
  /** Maximum frame delta in ms to clamp background-tab spikes (default: 64). */
  maxDeltaMs?: number | undefined;
  /** Whether playback wraps to 0 after reaching 1 when stopAt is unset (default: true). */
  loop?: boolean | undefined;
}

export interface PipelinePlaybackController {
  /** Normalized timeline position in [0, 1]. */
  progress: number;
  /** Discrete 0-based index in [0, stepCount - 1] (0 when stepCount is omitted). */
  stepIndex: number;
  /** True when actively advancing (inView && isPageVisible && playbackEnabled && !isHalted). */
  isPlaying: boolean;
  /** User/default intent: true when playback should run whenever inView && isPageVisible. */
  playbackEnabled: boolean;
  /** True when progress has reached stopAt (or 1 when loop is false). */
  isHalted: boolean;
  /** True when document.visibilityState !== "hidden". */
  isPageVisible: boolean;
  /** Toggle playbackEnabled; if halted at stopAt/end, restarts cleanly from 0. */
  toggle: () => void;
  /** Explicitly enable playback (overrides reducedMotion until paused). */
  play: () => void;
  /** Explicitly pause playback at the current progress without snapping. */
  pause: () => void;
  /** Pause playback due to scrubbing/selection, optionally jumping to nextProgress in [0, 1]. */
  pauseForScrub: (nextProgress?: number) => void;
  /** Set normalized progress directly (clamped to [0, 1]) without altering play/pause state. */
  setProgress: (nextProgress: number) => void;
  /** Reset progress to toProgress (default: 0) and optionally set playing state. */
  reset: (toProgress?: number, shouldPlay?: boolean) => void;
}

const DEFAULT_CYCLE_MS = 4800;
const DEFAULT_MAX_DELTA_MS = 64;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

function subscribeVisibility(onChange: () => void): () => void {
  document.addEventListener("visibilitychange", onChange);
  return () => {
    document.removeEventListener("visibilitychange", onChange);
  };
}

function getVisibilitySnapshot(): boolean {
  return document.visibilityState !== "hidden";
}

function getVisibilityServerSnapshot(): boolean {
  return true;
}

export function usePipelinePlayback(
  options: UsePipelinePlaybackOptions
): PipelinePlaybackController {
  const {
    inView,
    reducedMotion,
    cycleMs,
    initialProgress,
    reducedMotionProgress,
    stopAt,
    stepCount,
    maxDeltaMs,
    loop,
  } = options;

  const safeCycleMs =
    cycleMs !== undefined && Number.isFinite(cycleMs) && cycleMs > 0
      ? cycleMs
      : DEFAULT_CYCLE_MS;
  const safeMaxDeltaMs =
    maxDeltaMs !== undefined && Number.isFinite(maxDeltaMs) && maxDeltaMs > 0
      ? maxDeltaMs
      : DEFAULT_MAX_DELTA_MS;
  const safeInitialProgress = clamp01(initialProgress ?? 0);
  const safeReducedProgress = clamp01(
    reducedMotionProgress ?? safeInitialProgress
  );
  const normalizedStopAt =
    stopAt !== undefined && stopAt !== null && Number.isFinite(stopAt)
      ? clamp01(stopAt)
      : null;
  const shouldLoop = loop ?? true;

  const isPageVisible = useSyncExternalStore(
    subscribeVisibility,
    getVisibilitySnapshot,
    getVisibilityServerSnapshot
  );

  const [playbackOverride, setPlaybackOverride] = useState<boolean | null>(null);
  const [hasUserInteracted, setHasUserInteracted] = useState<boolean>(false);
  const [rawProgress, setRawProgress] = useState<number>(() =>
    reducedMotion ? safeReducedProgress : safeInitialProgress
  );

  const useRestingReducedState =
    reducedMotion && playbackOverride === null && !hasUserInteracted;
  const baseProgress = useRestingReducedState
    ? safeReducedProgress
    : rawProgress;
  const progress =
    normalizedStopAt !== null
      ? Math.min(baseProgress, normalizedStopAt)
      : baseProgress;

  const progressRef = useRef<number>(progress);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  const isHalted =
    normalizedStopAt !== null
      ? progress >= normalizedStopAt
      : !shouldLoop && progress >= 1;

  const playbackEnabled = playbackOverride ?? !reducedMotion;
  const isPlaying = inView && isPageVisible && playbackEnabled && !isHalted;

  const stepIndex =
    stepCount !== undefined && Number.isFinite(stepCount) && stepCount > 1
      ? Math.min(
          Math.floor(stepCount) - 1,
          Math.floor(progress * Math.floor(stepCount))
        )
      : 0;

  useEffect(() => {
    if (!isPlaying) {
      return;
    }

    let frameId = 0;
    let lastTime: number | null = null;

    const tick = (now: number) => {
      if (lastTime === null) {
        lastTime = now;
        frameId = window.requestAnimationFrame(tick);
        return;
      }

      const rawDelta = now - lastTime;
      lastTime = now;
      const dt = Math.max(0, Math.min(rawDelta, safeMaxDeltaMs));
      const candidate = progressRef.current + dt / safeCycleMs;

      if (normalizedStopAt !== null && candidate >= normalizedStopAt) {
        progressRef.current = normalizedStopAt;
        setRawProgress(normalizedStopAt);
        return;
      }

      if (!shouldLoop && candidate >= 1) {
        progressRef.current = 1;
        setRawProgress(1);
        return;
      }

      const next = candidate >= 1 ? candidate % 1 : candidate;
      progressRef.current = next;
      setRawProgress(next);
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [isPlaying, normalizedStopAt, safeCycleMs, safeMaxDeltaMs, shouldLoop]);

  const play = useCallback(() => {
    setHasUserInteracted(true);
    if (isHalted) {
      progressRef.current = 0;
      setRawProgress(0);
    } else {
      setRawProgress(progressRef.current);
    }
    setPlaybackOverride(true);
  }, [isHalted]);

  const pause = useCallback(() => {
    setHasUserInteracted(true);
    setRawProgress(progressRef.current);
    setPlaybackOverride(false);
  }, []);

  const toggle = useCallback(() => {
    if (isHalted) {
      setHasUserInteracted(true);
      progressRef.current = 0;
      setRawProgress(0);
      setPlaybackOverride(true);
      return;
    }

    if (playbackEnabled) {
      pause();
    } else {
      play();
    }
  }, [isHalted, pause, play, playbackEnabled]);

  const pauseForScrub = useCallback((nextProgress?: number) => {
    setHasUserInteracted(true);
    if (nextProgress !== undefined) {
      const clamped = clamp01(nextProgress);
      progressRef.current = clamped;
      setRawProgress(clamped);
    } else {
      setRawProgress(progressRef.current);
    }
    setPlaybackOverride(false);
  }, []);

  const setProgress = useCallback((nextProgress: number) => {
    const clamped = clamp01(nextProgress);
    setHasUserInteracted(true);
    progressRef.current = clamped;
    setRawProgress(clamped);
  }, []);

  const reset = useCallback((toProgress?: number, shouldPlay?: boolean) => {
    const target = clamp01(toProgress ?? 0);
    setHasUserInteracted(true);
    progressRef.current = target;
    setRawProgress(target);
    if (shouldPlay !== undefined) {
      setPlaybackOverride(shouldPlay);
    }
  }, []);

  return {
    progress,
    stepIndex,
    isPlaying,
    playbackEnabled,
    isHalted,
    isPageVisible,
    toggle,
    play,
    pause,
    pauseForScrub,
    setProgress,
    reset,
  };
}
