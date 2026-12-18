"use client";

import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type JSX,
} from "react";
import {
  AlertTriangle,
  Check,
  GitCommitHorizontal,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useTransform,
  type MotionValue,
} from "motion/react";
import {
  CPU_SERIES,
  DEFAULT_SELECTED_HOST_ID,
  DEPLOY_CYCLE_MS,
  DEPLOY_HOSTS,
  MEM_SERIES,
  SCAN_CONSTANTS,
  TRACE_CYCLE_MS,
  deriveDeploySnapshot,
  deriveScanSnapshot,
  deriveTraceSnapshot,
  getPointAlongPolyline,
  pointsToSvgPath,
  sampleSeriesAt,
  seriesToSvgPoints,
  type DeployHostId,
  type PipelineStageId,
  type Point,
  type ScanGateId,
  type ScanSnapshot,
} from "@/lib/pipeline-state";
import { cn } from "@/lib/utils";

interface CommitPipelineStageProps {
  stage: PipelineStageId;
  label: string;
  inView: boolean;
  reducedMotion: boolean;
  scrollProgress: MotionValue<number>;
}

interface ScanNodePlacement {
  readonly x: number;
  readonly y: number;
}

interface ScanFlowLayout {
  readonly id: "compact" | "wide";
  readonly viewBox: string;
  readonly nodeWidth: number;
  readonly nodeHeight: number;
  readonly pathPoints: readonly Point[];
  readonly pathD: string;
  readonly trivyStopRatio: number;
  readonly startNode: ScanNodePlacement;
  readonly gateNodes: Readonly<Record<ScanGateId, ScanNodePlacement>>;
  readonly endNode: ScanNodePlacement;
}

const COMPACT_PATH_POINTS: readonly Point[] = [
  [138, 38],
  [158, 38],
  [223, 38],
  [223, 87],
  [73, 87],
  [73, 136],
  [138, 136],
  [158, 136],
  [223, 136],
  [223, 185],
  [73, 185],
  [73, 234],
  [138, 234],
  [158, 234],
];

const WIDE_PATH_POINTS: readonly Point[] = [
  [120, 42],
  [144, 42],
  [256, 42],
  [280, 42],
  [336, 42],
  [336, 98],
  [64, 98],
  [64, 154],
  [120, 154],
  [144, 154],
  [256, 154],
  [280, 154],
];

const SCAN_LAYOUT_COMPACT: ScanFlowLayout = {
  id: "compact",
  viewBox: "0 0 296 276",
  nodeWidth: 130,
  nodeHeight: 56,
  pathPoints: COMPACT_PATH_POINTS,
  pathD: pointsToSvgPath(COMPACT_PATH_POINTS),
  trivyStopRatio: 0.59,
  startNode: { x: 8, y: 10 },
  gateNodes: {
    tests: { x: 158, y: 10 },
    sonarqube: { x: 8, y: 108 },
    trivy: { x: 158, y: 108 },
    gitleaks: { x: 8, y: 206 },
  },
  endNode: { x: 158, y: 206 },
};

const SCAN_LAYOUT_WIDE: ScanFlowLayout = {
  id: "wide",
  viewBox: "0 0 400 196",
  nodeWidth: 112,
  nodeHeight: 56,
  pathPoints: WIDE_PATH_POINTS,
  pathD: pointsToSvgPath(WIDE_PATH_POINTS),
  trivyStopRatio: 0.735,
  startNode: { x: 8, y: 14 },
  gateNodes: {
    tests: { x: 144, y: 14 },
    sonarqube: { x: 280, y: 14 },
    trivy: { x: 8, y: 126 },
    gitleaks: { x: 144, y: 126 },
  },
  endNode: { x: 280, y: 126 },
};

const TRACE_SVG_WIDTH = 360;
const TRACE_SVG_HEIGHT = 76;
const TRACE_TOP_PAD = 8;
const TRACE_BOTTOM_PAD = 6;
const TRACE_USABLE_HEIGHT = TRACE_SVG_HEIGHT - TRACE_TOP_PAD - TRACE_BOTTOM_PAD;
const TRACE_CPU_POINTS = seriesToSvgPoints(
  CPU_SERIES,
  TRACE_SVG_WIDTH,
  TRACE_SVG_HEIGHT,
  TRACE_TOP_PAD,
  TRACE_BOTTOM_PAD
);
const TRACE_MEM_POINTS = seriesToSvgPoints(
  MEM_SERIES,
  TRACE_SVG_WIDTH,
  TRACE_SVG_HEIGHT,
  TRACE_TOP_PAD,
  TRACE_BOTTOM_PAD
);
const TRACE_CPU_AREA_POINTS = `0,${String(TRACE_SVG_HEIGHT - TRACE_BOTTOM_PAD)} ${TRACE_CPU_POINTS} ${String(TRACE_SVG_WIDTH)},${String(TRACE_SVG_HEIGHT - TRACE_BOTTOM_PAD)}`;
const TRACE_TIMELINE_TICKS = [
  { label: "09:40", pct: 18 },
  { label: "09:41", pct: 52 },
  { label: "09:42", pct: 86 },
] as const;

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

function getDiscreteBucketKey(
  stage: PipelineStageId,
  progress: number,
  stopAt: number | null,
  stepCount: number | undefined
): string {
  if (stage === "deploy") {
    const count =
      stepCount !== undefined && Number.isFinite(stepCount) && stepCount > 1
        ? Math.floor(stepCount)
        : 1;
    return String(Math.min(count - 1, Math.floor(progress * count)));
  }
  if (stage === "scan") {
    const snap = deriveScanSnapshot(progress, stopAt !== null);
    return `${snap.status}:${snap.gates.map((g) => g.status).join(",")}`;
  }
  const snap = deriveTraceSnapshot(progress * 100);
  return `${String(snap.roundedPlayhead)}:${snap.windowId}:${String(snap.cpuPct)}:${String(snap.memPct)}`;
}

function useStagePlayback(options: {
  stage: PipelineStageId;
  inView: boolean;
  reducedMotion: boolean;
  cycleMs: number;
  initialProgress: number;
  reducedMotionProgress: number;
  stopAt: number | null;
  stepCount?: number | undefined;
}) {
  const {
    stage,
    inView,
    reducedMotion,
    cycleMs,
    initialProgress,
    reducedMotionProgress,
    stopAt,
    stepCount,
  } = options;

  const safeCycleMs = Number.isFinite(cycleMs) && cycleMs > 0 ? cycleMs : 4800;
  const safeInitialProgress = clamp01(initialProgress);
  const safeReducedProgress = clamp01(reducedMotionProgress);
  const normalizedStopAt =
    stopAt !== null && Number.isFinite(stopAt) ? clamp01(stopAt) : null;

  const isPageVisible = useSyncExternalStore(
    subscribeVisibility,
    getVisibilitySnapshot,
    getVisibilityServerSnapshot
  );

  const [playbackOverride, setPlaybackOverride] = useState<boolean | null>(
    null
  );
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

  const progressMv = useMotionValue(progress);
  const progressRef = useRef<number>(progress);
  const discreteKeyRef = useRef<string>(
    getDiscreteBucketKey(stage, progress, normalizedStopAt, stepCount)
  );

  const isHalted =
    normalizedStopAt !== null ? progress >= normalizedStopAt : false;
  const playbackEnabled = playbackOverride ?? !reducedMotion;
  const isPlaying = inView && isPageVisible && playbackEnabled && !isHalted;

  const stepIndex =
    stepCount !== undefined && Number.isFinite(stepCount) && stepCount > 1
      ? Math.min(
          Math.floor(stepCount) - 1,
          Math.floor(progress * Math.floor(stepCount))
        )
      : 0;

  useLayoutEffect(() => {
    if (useRestingReducedState) {
      const target =
        normalizedStopAt !== null
          ? Math.min(safeReducedProgress, normalizedStopAt)
          : safeReducedProgress;
      progressRef.current = target;
      progressMv.set(target);
      discreteKeyRef.current = getDiscreteBucketKey(
        stage,
        target,
        normalizedStopAt,
        stepCount
      );
    }
  }, [
    normalizedStopAt,
    progressMv,
    safeReducedProgress,
    stage,
    stepCount,
    useRestingReducedState,
  ]);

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
      const dt = Math.max(0, Math.min(rawDelta, DEFAULT_MAX_DELTA_MS));
      const candidate = progressRef.current + dt / safeCycleMs;

      if (normalizedStopAt !== null && candidate >= normalizedStopAt) {
        progressRef.current = normalizedStopAt;
        progressMv.set(normalizedStopAt);
        discreteKeyRef.current = getDiscreteBucketKey(
          stage,
          normalizedStopAt,
          normalizedStopAt,
          stepCount
        );
        setRawProgress(normalizedStopAt);
        return;
      }

      const next = candidate >= 1 ? candidate % 1 : candidate;
      progressRef.current = next;
      progressMv.set(next);

      const nextKey = getDiscreteBucketKey(
        stage,
        next,
        normalizedStopAt,
        stepCount
      );
      if (nextKey !== discreteKeyRef.current) {
        discreteKeyRef.current = nextKey;
        setRawProgress(next);
      }

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [isPlaying, normalizedStopAt, progressMv, safeCycleMs, stage, stepCount]);

  const syncExactProgress = useCallback(
    (target: number) => {
      const clamped = clamp01(target);
      progressRef.current = clamped;
      progressMv.set(clamped);
      discreteKeyRef.current = getDiscreteBucketKey(
        stage,
        clamped,
        normalizedStopAt,
        stepCount
      );
      setRawProgress(clamped);
    },
    [normalizedStopAt, progressMv, stage, stepCount]
  );

  const play = useCallback(() => {
    setHasUserInteracted(true);
    if (isHalted) {
      syncExactProgress(0);
    } else {
      syncExactProgress(progressRef.current);
    }
    setPlaybackOverride(true);
  }, [isHalted, syncExactProgress]);

  const pause = useCallback(() => {
    setHasUserInteracted(true);
    syncExactProgress(progressRef.current);
    setPlaybackOverride(false);
  }, [syncExactProgress]);

  const toggle = useCallback(() => {
    if (isHalted) {
      setHasUserInteracted(true);
      syncExactProgress(0);
      setPlaybackOverride(true);
      return;
    }

    if (playbackEnabled) {
      pause();
    } else {
      play();
    }
  }, [isHalted, pause, play, playbackEnabled, syncExactProgress]);

  const pauseForScrub = useCallback(
    (nextProgress?: number) => {
      setHasUserInteracted(true);
      syncExactProgress(
        nextProgress !== undefined ? nextProgress : progressRef.current
      );
      setPlaybackOverride(false);
    },
    [syncExactProgress]
  );

  const setProgress = useCallback(
    (nextProgress: number) => {
      setHasUserInteracted(true);
      syncExactProgress(nextProgress);
    },
    [syncExactProgress]
  );

  const reset = useCallback(
    (toProgress?: number, shouldPlay?: boolean) => {
      setHasUserInteracted(true);
      syncExactProgress(toProgress ?? 0);
      if (shouldPlay !== undefined) {
        setPlaybackOverride(shouldPlay);
      }
    },
    [syncExactProgress]
  );

  return {
    progress,
    progressMv,
    stepIndex,
    isPlaying,
    playbackEnabled,
    isHalted,
    toggle,
    pauseForScrub,
    setProgress,
    reset,
  };
}

const ScanFlowSvg = memo(function ScanFlowSvg({
  layout,
  snapshot,
  progressMv,
  cveSimulated,
  isPlaying,
  prefersReducedMotion,
  className,
}: {
  layout: ScanFlowLayout;
  snapshot: ScanSnapshot;
  progressMv: MotionValue<number>;
  cveSimulated: boolean;
  isPlaying: boolean;
  prefersReducedMotion: boolean;
  className: string;
}): JSX.Element {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const isVisibleRef = useRef(true);
  const pathRef = useRef<SVGPathElement | null>(null);
  const dotRef = useRef<SVGCircleElement | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        isVisibleRef.current = entry.contentRect.width > 0;
      }
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  }, []);

  const syncVisual = useCallback(
    (phaseValue: number) => {
      if (!isVisibleRef.current) return;
      const nextSnap = deriveScanSnapshot(phaseValue, cveSimulated);
      const nextRatio = nextSnap.isBlocked
        ? layout.trivyStopRatio
        : nextSnap.progressRatio;
      if (pathRef.current) {
        pathRef.current.style.strokeDashoffset = String(1 - nextRatio);
      }
      if (dotRef.current) {
        const pos = getPointAlongPolyline(layout.pathPoints, nextRatio);
        dotRef.current.setAttribute("cx", pos.x.toFixed(2));
        dotRef.current.setAttribute("cy", pos.y.toFixed(2));
      }
    },
    [cveSimulated, layout.pathPoints, layout.trivyStopRatio]
  );

  useLayoutEffect(() => {
    syncVisual(progressMv.get());
  }, [progressMv, snapshot, syncVisual]);

  useEffect(() => progressMv.on("change", syncVisual), [progressMv, syncVisual]);

  const visualRatio = snapshot.isBlocked
    ? layout.trivyStopRatio
    : snapshot.progressRatio;
  const pulsePos = getPointAlongPolyline(layout.pathPoints, visualRatio);
  const badgeX = layout.nodeWidth - 25;

  return (
    <svg
      ref={svgRef}
      viewBox={layout.viewBox}
      className={className}
      data-scan-layout={layout.id}
      role="img"
      aria-label={
        snapshot.isBlocked
          ? "Pipeline stopped at Trivy gate due to a simulated base image vulnerability"
          : "Git push flowing through Tests, SonarQube, Trivy, and Gitleaks gates to Verified image"
      }
    >
      {/* Base rail path */}
      <path
        d={layout.pathD}
        fill="none"
        className="stroke-border-strong"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Active progress overlay */}
      <path
        ref={pathRef}
        d={layout.pathD}
        fill="none"
        className={
          snapshot.isBlocked
            ? "stroke-primary"
            : "stroke-[#166534] dark:stroke-[#4ade80]"
        }
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={1 - visualRatio}
      />

      {/* Traveling pulse dot */}
      {!prefersReducedMotion && isPlaying && !snapshot.isBlocked && (
        <circle
          ref={dotRef}
          cx={pulsePos.x}
          cy={pulsePos.y}
          r={4.5}
          fill="var(--primary)"
          stroke="var(--surface-elevated)"
          strokeWidth={1.5}
        />
      )}

      {/* Node 0: git push */}
      <g
        transform={`translate(${String(layout.startNode.x)}, ${String(layout.startNode.y)})`}
      >
        <rect
          width={layout.nodeWidth}
          height={layout.nodeHeight}
          rx={10}
          className="fill-surface-subtle stroke-border-strong"
          strokeWidth={1.25}
        />
        <GitCommitHorizontal
          x={9}
          y={11}
          width={14}
          height={14}
          className="text-accent-foreground"
        />
        <text
          x={27}
          y={23}
          fontSize={12.5}
          className="fill-foreground font-mono font-semibold"
        >
          git push
        </text>
        <text
          x={9}
          y={44}
          fontSize={12}
          className="fill-muted-foreground font-mono"
        >
          origin/main
        </text>
      </g>

      {/* Gates: Tests, SonarQube, Trivy, Gitleaks */}
      {snapshot.gates.map((gate) => {
        const placement = layout.gateNodes[gate.id];
        const isAlert = gate.status === "blocked";
        const isPassed = gate.status === "passed";
        return (
          <g
            key={gate.id}
            transform={`translate(${String(placement.x)}, ${String(placement.y)})`}
          >
            <rect
              width={layout.nodeWidth}
              height={layout.nodeHeight}
              rx={10}
              className={
                isAlert
                  ? "fill-accent stroke-primary"
                  : isPassed
                    ? "fill-surface-elevated stroke-[#166534] dark:stroke-[#4ade80]"
                    : "fill-surface-subtle stroke-border-strong"
              }
              strokeWidth={isAlert || isPassed ? 1.6 : 1.2}
            />
            <text
              x={10}
              y={24}
              fontSize={13}
              className="fill-foreground font-semibold"
            >
              {gate.label}
            </text>
            <text
              x={10}
              y={44}
              fontSize={12}
              className={
                isAlert
                  ? "fill-accent-foreground font-mono font-semibold"
                  : isPassed
                    ? "fill-[#166534] font-mono font-medium dark:fill-[#4ade80]"
                    : "fill-muted-foreground font-mono"
              }
            >
              {gate.statusText}
            </text>
            {isAlert && (
              <g transform={`translate(${String(badgeX)}, 10)`}>
                <circle
                  cx={8.5}
                  cy={8.5}
                  r={8.5}
                  fill="var(--primary)"
                  fillOpacity={0.18}
                />
                <AlertTriangle
                  x={3}
                  y={3}
                  width={11}
                  height={11}
                  className="text-accent-foreground"
                  strokeWidth={2.3}
                />
              </g>
            )}
            {!isAlert && isPassed && (
              <g transform={`translate(${String(badgeX)}, 10)`}>
                <circle
                  cx={8.5}
                  cy={8.5}
                  r={8.5}
                  className="fill-[#166534]/15 dark:fill-[#4ade80]/15"
                />
                <Check
                  x={3}
                  y={3}
                  width={11}
                  height={11}
                  className="text-[#166534] dark:text-[#4ade80]"
                  strokeWidth={2.5}
                />
              </g>
            )}
          </g>
        );
      })}

      {/* End node: Verified image / Publish blocked */}
      <g
        transform={`translate(${String(layout.endNode.x)}, ${String(layout.endNode.y)})`}
      >
        <rect
          width={layout.nodeWidth}
          height={layout.nodeHeight}
          rx={10}
          className={
            snapshot.isBlocked
              ? "fill-accent stroke-primary"
              : snapshot.allVerified
                ? "fill-[#166534]/10 stroke-[#166534] dark:fill-[#4ade80]/10 dark:stroke-[#4ade80]"
                : "fill-surface-subtle stroke-border-strong"
          }
          strokeWidth={snapshot.allVerified || snapshot.isBlocked ? 1.6 : 1.2}
        />
        {snapshot.isBlocked ? (
          <ShieldAlert
            x={9}
            y={11}
            width={14}
            height={14}
            className="text-accent-foreground"
          />
        ) : (
          <ShieldCheck
            x={9}
            y={11}
            width={14}
            height={14}
            className={
              snapshot.allVerified
                ? "text-[#166534] dark:text-[#4ade80]"
                : "text-muted-foreground"
            }
          />
        )}
        <text
          x={27}
          y={23}
          fontSize={13}
          className="fill-foreground font-semibold"
        >
          {snapshot.isBlocked ? "Publish" : "Verified"}
        </text>
        <text
          x={9}
          y={44}
          fontSize={12}
          className={
            snapshot.isBlocked
              ? "fill-accent-foreground font-mono font-semibold"
              : snapshot.allVerified
                ? "fill-[#166534] font-mono font-medium dark:fill-[#4ade80]"
                : "fill-muted-foreground font-mono"
          }
        >
          {snapshot.isBlocked ? "blocked" : "image ready"}
        </text>
      </g>
    </svg>
  );
});

const ScanScene = memo(function ScanScene({
  phase,
  progressMv,
  cveSimulated,
  isPlaying,
  prefersReducedMotion,
  onToggleCve,
  onPatchRerun,
}: {
  phase: number;
  progressMv: MotionValue<number>;
  cveSimulated: boolean;
  isPlaying: boolean;
  prefersReducedMotion: boolean;
  onToggleCve: () => void;
  onPatchRerun: () => void;
}): JSX.Element {
  const snapshot = deriveScanSnapshot(phase, cveSimulated);

  return (
    <div
      className="flex flex-1 flex-col justify-between gap-3.5"
      data-scan-status={snapshot.status}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            01 · CI Gateways
          </span>
          <span className="inline-flex items-center rounded-md border border-border bg-surface-elevated px-2 py-0.5 font-mono text-xs font-medium text-muted-foreground">
            Illustrative example
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium",
              snapshot.isBlocked
                ? "border-primary/40 bg-accent text-accent-foreground"
                : snapshot.allVerified
                  ? "border-[#166534]/35 bg-[#166534]/10 text-[#166534] dark:border-[#4ade80]/35 dark:bg-[#4ade80]/10 dark:text-[#4ade80]"
                  : "border-border bg-surface-elevated text-muted-foreground"
            )}
          >
            {snapshot.statusLabel}
          </span>
        </div>

        <button
          type="button"
          data-scan-action="toggle-cve"
          onClick={onToggleCve}
          aria-pressed={cveSimulated}
          className={cn(
            "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
            cveSimulated
              ? "border-primary bg-primary text-primary-foreground hover:opacity-95"
              : "border-border-strong bg-surface-elevated text-foreground hover:bg-secondary"
          )}
        >
          {cveSimulated ? (
            <>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Patch base image
            </>
          ) : (
            <>
              <ShieldAlert
                className="h-3.5 w-3.5 text-accent-foreground"
                aria-hidden="true"
              />
              Simulate Trivy CVE
            </>
          )}
        </button>
      </div>

      <div className="@container rounded-xl border border-border bg-surface-elevated p-2 sm:p-4">
        <ScanFlowSvg
          layout={SCAN_LAYOUT_COMPACT}
          snapshot={snapshot}
          progressMv={progressMv}
          cveSimulated={cveSimulated}
          isPlaying={isPlaying}
          prefersReducedMotion={prefersReducedMotion}
          className="block h-auto w-full @min-[400px]:hidden"
        />
        <ScanFlowSvg
          layout={SCAN_LAYOUT_WIDE}
          snapshot={snapshot}
          progressMv={progressMv}
          cveSimulated={cveSimulated}
          isPlaying={isPlaying}
          prefersReducedMotion={prefersReducedMotion}
          className="hidden h-auto w-full @min-[400px]:block"
        />
      </div>

      {/* Status / CVE banner */}
      {snapshot.showCveBanner ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/40 bg-accent px-3.5 py-2.5 text-xs"
        >
          <span className="font-medium text-accent-foreground">
            Simulated CVE flagged at Trivy — publish blocked until patched
          </span>
          <button
            type="button"
            data-scan-action="patch-rerun"
            onClick={onPatchRerun}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-mono text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Patch &amp; re-run
          </button>
        </div>
      ) : (
        <p className="m-0 font-mono text-xs leading-relaxed text-muted-foreground">
          Production workflow: shared GitLab CI templates run tests, SonarQube,
          Trivy, and Gitleaks on every commit.
        </p>
      )}
    </div>
  );
});

const DeployScene = memo(function DeployScene({
  rollingIndex,
  isPlaying,
  prefersReducedMotion,
}: {
  rollingIndex: number;
  isPlaying: boolean;
  prefersReducedMotion: boolean;
}): JSX.Element {
  const [selectedHostId, setSelectedHostId] = useState<DeployHostId>(
    DEFAULT_SELECTED_HOST_ID
  );

  const snapshot = deriveDeploySnapshot(rollingIndex, selectedHostId, isPlaying);

  return (
    <div className="flex flex-1 flex-col justify-between gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          02 · Simulated rollout
        </span>
        <span className="inline-flex items-center rounded-md border border-border bg-surface-elevated px-2 py-0.5 font-mono text-xs font-medium text-muted-foreground">
          Illustrative example
        </span>
      </div>

      {/* Top routing bar: HTTPS/TLS -> Nginx Proxy */}
      <div className="flex flex-col items-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface-elevated px-2.5 py-1.5 font-mono text-xs font-semibold text-foreground">
            <Lock
              className="h-3.5 w-3.5 text-[#166534] dark:text-[#4ade80]"
              aria-hidden="true"
            />
            HTTPS / TLS
          </div>

          <svg
            viewBox="0 0 36 14"
            className="h-3.5 w-8 shrink-0"
            aria-hidden="true"
          >
            <line
              x1={2}
              y1={7}
              x2={30}
              y2={7}
              className="stroke-border-strong"
              strokeWidth={1.75}
            />
            <polygon points="28,3 35,7 28,11" className="fill-primary" />
          </svg>

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-primary/50 bg-surface-elevated px-2.5 py-1.5 font-mono text-xs font-semibold text-foreground">
            <Server
              className="h-3.5 w-3.5 text-accent-foreground"
              aria-hidden="true"
            />
            Nginx Proxy
          </div>
        </div>

        {/* Vertical stem down from Nginx */}
        <svg viewBox="0 0 24 20" className="h-5 w-6" aria-hidden="true">
          <line
            x1={12}
            y1={0}
            x2={12}
            y2={20}
            stroke="var(--primary)"
            strokeWidth={2}
          />
          {!prefersReducedMotion && isPlaying && (
            <circle cx={12} cy={10} r={2.8} fill="var(--primary)" />
          )}
        </svg>

        <div className="w-full rounded-xl border border-border bg-surface-elevated p-2.5 sm:p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
            <p className="m-0 font-mono text-xs font-semibold text-foreground">
              7 Linux VPS hosts · 16 services
            </p>
            <span className="font-mono text-xs text-muted-foreground">
              Simulated host status
            </span>
          </div>
          <div
            role="group"
            aria-label="Seven Linux VPS hosts"
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {snapshot.hosts.map((host) => (
              <button
                key={host.id}
                type="button"
                data-deploy-host={host.id}
                data-host-status={host.status}
                onClick={() => {
                  setSelectedHostId(host.id);
                }}
                aria-pressed={host.isSelected}
                className={cn(
                  "flex min-h-[46px] flex-col items-center justify-center rounded-lg border px-2 py-1.5 font-mono transition-colors",
                  host.isSelected
                    ? "border-primary bg-accent text-accent-foreground"
                    : host.isRolling
                      ? "border-[#166534] bg-[#166534]/10 text-foreground dark:border-[#4ade80] dark:bg-[#4ade80]/10"
                      : "border-border bg-surface-subtle text-foreground hover:border-border-strong"
                )}
              >
                <span className="text-xs font-semibold leading-tight">
                  {host.id}
                </span>
                <span
                  className={cn(
                    "mt-0.5 flex items-center gap-1 text-xs leading-tight",
                    host.isSelected
                      ? "text-accent-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "inline-block h-1.5 w-1.5 shrink-0 rounded-full",
                      host.isSelected
                        ? "bg-primary"
                        : "bg-[#166534] dark:bg-[#4ade80]"
                    )}
                  />
                  {host.statusLabel}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Inspection readout */}
      <div
        role="status"
        className="rounded-xl border border-border bg-surface-elevated px-3 py-2 font-mono text-xs leading-relaxed break-words text-foreground"
      >
        {snapshot.statusReadout}
      </div>
    </div>
  );
});

const TraceScene = memo(function TraceScene({
  playhead,
  progressMv,
  onPauseForScrub,
}: {
  playhead: number;
  progressMv: MotionValue<number>;
  onPauseForScrub: (nextProgress: number) => void;
}): JSX.Element {
  const snapshot = deriveTraceSnapshot(playhead);
  const svgLineRef = useRef<SVGLineElement | null>(null);
  const svgDotRef = useRef<SVGCircleElement | null>(null);

  const playheadPct = useTransform(progressMv, (p) =>
    (clamp01(p) * 100).toFixed(2)
  );
  const playheadBarTransform = useMotionTemplate`translate3d(${playheadPct}%, 0, 0)`;

  const syncTraceSvg = useCallback((p: number) => {
    const pct = clamp01(p) * 100;
    const x = (pct / 100) * TRACE_SVG_WIDTH;
    const y =
      TRACE_SVG_HEIGHT -
      TRACE_BOTTOM_PAD -
      (sampleSeriesAt(CPU_SERIES, pct) / 100) * TRACE_USABLE_HEIGHT;
    if (svgLineRef.current) {
      svgLineRef.current.setAttribute("x1", x.toFixed(2));
      svgLineRef.current.setAttribute("x2", x.toFixed(2));
    }
    if (svgDotRef.current) {
      svgDotRef.current.setAttribute("cx", x.toFixed(2));
      svgDotRef.current.setAttribute("cy", y.toFixed(2));
    }
  }, []);

  useLayoutEffect(() => {
    syncTraceSvg(progressMv.get());
  }, [playhead, progressMv, syncTraceSvg]);

  useEffect(() => progressMv.on("change", syncTraceSvg), [progressMv, syncTraceSvg]);

  const playheadX = (snapshot.playhead / 100) * TRACE_SVG_WIDTH;
  const playheadCpuY =
    TRACE_SVG_HEIGHT -
    TRACE_BOTTOM_PAD -
    (sampleSeriesAt(CPU_SERIES, snapshot.playhead) / 100) * TRACE_USABLE_HEIGHT;

  const handleJumpMoment = (position: number) => {
    onPauseForScrub(position / 100);
  };

  return (
    <div
      className="flex flex-1 flex-col justify-between gap-3"
      data-trace-window={snapshot.windowId}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            03 · Grafana Timeline
          </span>
          <span className="inline-flex items-center rounded-md border border-border bg-surface-elevated px-2 py-0.5 font-mono text-xs font-medium text-muted-foreground">
            Illustrative example
          </span>
        </div>
        <span className="font-mono text-xs font-medium text-foreground">
          {snapshot.windowLabel}
        </span>
      </div>

      {/* Lane 1: Loki logs */}
      <div className="rounded-xl border border-border bg-surface-elevated p-2.5 sm:p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold text-foreground">
            Loki logs
          </span>
          <span className="font-mono text-xs text-muted-foreground">
            Promtail · 7 hosts
          </span>
        </div>

        {/* Scoped relative wrapper so playhead aligns with log rows and never overlaps the header */}
        <div className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
          >
            <motion.div
              className="h-full w-full will-change-transform"
              style={{
                transform: playheadBarTransform,
                backfaceVisibility: "hidden",
              }}
            >
              <div className="h-full w-px bg-primary/45" />
            </motion.div>
          </div>

          <div className="relative z-10 flex flex-col gap-1.5">
            {snapshot.logs.map((row) => {
              const isSpike = row.level === "warn";
              const isRecovered = row.level === "recovered";
              return (
                <div
                  key={row.timestamp}
                  data-trace-log={row.windowId}
                  data-active={row.isActive ? "true" : "false"}
                  className={cn(
                    "flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-lg border px-2 py-1.5 font-mono text-xs transition-colors",
                    row.isActive && isSpike
                      ? "border-primary/60 bg-accent text-foreground"
                      : row.isActive && isRecovered
                        ? "border-[#166534]/45 bg-[#166534]/10 text-foreground dark:border-[#4ade80]/45 dark:bg-[#4ade80]/10"
                        : row.isActive
                          ? "border-border-strong bg-surface-subtle text-foreground"
                          : "border-transparent bg-surface-subtle/60 text-muted-foreground"
                  )}
                >
                  <span className="shrink-0 font-semibold text-foreground">
                    {row.timestamp}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded px-1.5 py-0.5 text-xs",
                      isSpike
                        ? "bg-accent font-semibold text-accent-foreground"
                        : isRecovered
                          ? "bg-[#166534]/15 font-semibold text-[#166534] dark:bg-[#4ade80]/15 dark:text-[#4ade80]"
                          : "bg-secondary text-foreground"
                    )}
                  >
                    {row.service}
                  </span>
                  <span className="min-w-0 break-words">{row.message}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Lane 2: Prometheus host metrics */}
      <div className="rounded-xl border border-border bg-surface-elevated p-2.5 sm:p-3">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold text-foreground">
            Prometheus host metrics
          </span>
          <div className="flex items-center gap-3 font-mono text-xs">
            <span className="font-semibold text-accent-foreground">
              CPU {String(snapshot.cpuPct)}%
            </span>
            <span className="text-muted-foreground">
              Mem {String(snapshot.memPct)}%
            </span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${String(TRACE_SVG_WIDTH)} ${String(TRACE_SVG_HEIGHT)}`}
          className="h-auto w-full"
          role="img"
          aria-label={`Illustrative Prometheus CPU and memory chart showing a spike at 09:41. Current marker at ${snapshot.windowLabel}, CPU ${String(snapshot.cpuPct)} percent.`}
        >
          {/* Reference gridlines */}
          {[25, 50, 75].map((pct) => {
            const y =
              TRACE_SVG_HEIGHT -
              TRACE_BOTTOM_PAD -
              (pct / 100) * TRACE_USABLE_HEIGHT;
            return (
              <line
                key={pct}
                x1={0}
                y1={y}
                x2={TRACE_SVG_WIDTH}
                y2={y}
                className="stroke-border"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
            );
          })}

          {/* Baseline axis */}
          <line
            x1={0}
            y1={TRACE_SVG_HEIGHT - TRACE_BOTTOM_PAD}
            x2={TRACE_SVG_WIDTH}
            y2={TRACE_SVG_HEIGHT - TRACE_BOTTOM_PAD}
            className="stroke-border-strong"
            strokeWidth={1}
          />

          {/* Memory secondary dashed series */}
          <polyline
            fill="none"
            points={TRACE_MEM_POINTS}
            className="stroke-muted-foreground/60"
            strokeDasharray="4 3"
            strokeWidth={1.5}
          />

          {/* CPU filled area */}
          <polygon
            points={TRACE_CPU_AREA_POINTS}
            fill="var(--primary)"
            fillOpacity={0.14}
          />

          {/* CPU primary polyline */}
          <polyline
            fill="none"
            points={TRACE_CPU_POINTS}
            stroke="var(--primary)"
            strokeWidth={2.2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Timeline tick marks (labels rendered in crisp HTML below) */}
          {TRACE_TIMELINE_TICKS.map((tick) => {
            const x = (tick.pct / 100) * TRACE_SVG_WIDTH;
            return (
              <line
                key={tick.label}
                x1={x}
                y1={TRACE_SVG_HEIGHT - TRACE_BOTTOM_PAD}
                x2={x}
                y2={TRACE_SVG_HEIGHT - TRACE_BOTTOM_PAD + 4}
                className="stroke-border-strong"
                strokeWidth={1.2}
              />
            );
          })}

          {/* Synchronized vertical playhead */}
          <line
            ref={svgLineRef}
            x1={playheadX}
            y1={4}
            x2={playheadX}
            y2={TRACE_SVG_HEIGHT - TRACE_BOTTOM_PAD}
            stroke="var(--foreground)"
            strokeOpacity={0.65}
            strokeWidth={1.4}
          />
          <circle
            ref={svgDotRef}
            cx={playheadX}
            cy={playheadCpuY}
            r={4}
            fill="var(--primary)"
            stroke="var(--surface-elevated)"
            strokeWidth={1.6}
          />
        </svg>

        {/* Crisp HTML timeline axis labels (>= 12px at all widths) */}
        <div
          className="relative mt-1.5 h-4 w-full font-mono text-xs leading-none text-muted-foreground"
          aria-hidden="true"
        >
          {TRACE_TIMELINE_TICKS.map((tick) => (
            <span
              key={tick.label}
              className="absolute top-0 -translate-x-1/2"
              style={{ left: `${String(tick.pct)}%` }}
            >
              {tick.label}
            </span>
          ))}
        </div>
      </div>

      {/* Scrubbing controls: moment pills + accessible range slider */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {snapshot.moments.map((moment) => (
            <button
              key={moment.windowId}
              type="button"
              data-trace-moment={moment.windowId}
              onClick={() => {
                handleJumpMoment(moment.position);
              }}
              aria-pressed={moment.isActive}
              className={cn(
                "min-h-[36px] rounded-lg border px-2.5 py-1.5 font-mono text-xs font-medium transition-colors",
                moment.isActive
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border bg-surface-elevated text-muted-foreground hover:border-border-strong hover:text-foreground"
              )}
            >
              {moment.label}
            </button>
          ))}
        </div>

        <input
          type="range"
          min={0}
          max={100}
          value={snapshot.roundedPlayhead}
          onChange={(event) => {
            onPauseForScrub(Number(event.currentTarget.value) / 100);
          }}
          aria-label="Inspect timeline moment"
          aria-valuetext={`${snapshot.windowLabel}, CPU ${String(snapshot.cpuPct)} percent`}
          className="h-9 w-full cursor-pointer accent-[var(--primary)]"
        />
      </div>
    </div>
  );
});

const DotGridBackground = memo(function DotGridBackground({
  patternId,
}: {
  patternId: string;
}): JSX.Element {
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full text-foreground/[0.06]"
      style={{ transform: "translateZ(0)" }}
      aria-hidden="true"
    >
      <defs>
        <pattern
          id={patternId}
          width="18"
          height="18"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1.5" cy="1.5" r="1" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
});

const ScrollProgressBar = memo(function ScrollProgressBar({
  scrollProgress,
}: {
  scrollProgress: MotionValue<number>;
}): JSX.Element {
  return (
    <div
      className="relative z-10 h-0.5 w-full bg-border/60"
      aria-hidden="true"
    >
      <motion.div
        className="h-full origin-left bg-primary will-change-transform"
        style={{
          scaleX: scrollProgress,
          backfaceVisibility: "hidden",
        }}
      />
    </div>
  );
});

export function CommitPipelineStage({
  stage,
  label,
  inView,
  reducedMotion,
  scrollProgress,
}: CommitPipelineStageProps): JSX.Element {
  const dotGridId = useId();
  const [cveSimulated, setCveSimulated] = useState<boolean>(false);

  const cycleMs =
    stage === "scan"
      ? SCAN_CONSTANTS.CYCLE_MS
      : stage === "deploy"
        ? DEPLOY_CYCLE_MS
        : TRACE_CYCLE_MS;

  const initialProgress = stage === "trace" ? 0.18 : 0;
  const reducedMotionProgress =
    stage === "scan"
      ? SCAN_CONSTANTS.RESTING_PHASE
      : stage === "trace"
        ? 0.52
        : 0;

  const playback = useStagePlayback({
    stage,
    inView,
    reducedMotion,
    cycleMs,
    initialProgress,
    reducedMotionProgress,
    stopAt:
      stage === "scan" && cveSimulated ? SCAN_CONSTANTS.TRIVY_STOP_PHASE : null,
    stepCount: stage === "deploy" ? DEPLOY_HOSTS.length : undefined,
  });

  const { reset: resetPlayback, setProgress: setPlaybackProgress } = playback;

  const handleToggleCve = useCallback(() => {
    if (cveSimulated) {
      setCveSimulated(false);
      resetPlayback(
        reducedMotion ? SCAN_CONSTANTS.RESTING_PHASE : 0,
        !reducedMotion
      );
    } else {
      setCveSimulated(true);
      setPlaybackProgress(SCAN_CONSTANTS.TRIVY_STOP_PHASE);
    }
  }, [cveSimulated, reducedMotion, resetPlayback, setPlaybackProgress]);

  const handlePatchRerun = useCallback(() => {
    setCveSimulated(false);
    resetPlayback(
      reducedMotion ? SCAN_CONSTANTS.RESTING_PHASE : 0,
      !reducedMotion
    );
  }, [reducedMotion, resetPlayback]);

  const isActivelyEnabled = playback.playbackEnabled && !playback.isHalted;

  return (
    <div
      data-pipeline-stage={stage}
      data-playing={playback.isPlaying ? "true" : "false"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      className="relative overflow-hidden rounded-2xl border border-border bg-surface-subtle/80 shadow-sm"
    >
      <DotGridBackground patternId={dotGridId} />

      <div className="relative z-10 flex items-center justify-between gap-2 border-b border-border bg-surface-elevated/85 px-3 py-2.5 sm:px-4">
        <span className="font-mono text-xs font-semibold text-foreground">
          {label}
        </span>
        <button
          type="button"
          onClick={playback.toggle}
          aria-label={
            isActivelyEnabled
              ? `Pause ${label} animation`
              : `Play ${label} animation`
          }
          aria-pressed={!isActivelyEnabled}
          className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-surface-subtle text-foreground transition-colors hover:border-border-strong hover:bg-secondary"
        >
          {isActivelyEnabled ? (
            <Pause className="size-3.5" aria-hidden="true" />
          ) : (
            <Play className="size-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="relative z-10 p-3 sm:p-6">
        {stage === "scan" && (
          <ScanScene
            phase={playback.progress}
            progressMv={playback.progressMv}
            cveSimulated={cveSimulated}
            isPlaying={playback.isPlaying}
            prefersReducedMotion={reducedMotion}
            onToggleCve={handleToggleCve}
            onPatchRerun={handlePatchRerun}
          />
        )}
        {stage === "deploy" && (
          <DeployScene
            rollingIndex={playback.stepIndex}
            isPlaying={playback.isPlaying}
            prefersReducedMotion={reducedMotion}
          />
        )}
        {stage === "trace" && (
          <TraceScene
            playhead={playback.progress * 100}
            progressMv={playback.progressMv}
            onPauseForScrub={playback.pauseForScrub}
          />
        )}
      </div>

      {!reducedMotion && <ScrollProgressBar scrollProgress={scrollProgress} />}
    </div>
  );
}
