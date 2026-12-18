"use client";

import {
  memo,
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import { motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Cpu,
  FileText,
  FolderArchive,
  Globe,
  HardDrive,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trophy,
  Wrench,
} from "lucide-react";
import {
  INCIDENT_SCENARIOS,
  type IncidentScenario,
  type MissionId,
} from "@/data/command-game";
import {
  buildDeterministicSeries,
  computeMissionScore,
  createAllInitialSessions,
  getScenarioById,
  reduceMissionState,
  sampleMetricDeterministic,
  type GameMode,
  type IncidentPhase,
  type MissionAction,
  type MissionSessionState,
} from "@/lib/command-game-engine";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

const HISTORY_LEN = 18;
const BEST_SCORE_STORAGE_KEY = "oncall_best_scores_v1";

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

const Sparkline = memo(function Sparkline({
  values,
  max,
  tone,
  label,
}: {
  values: readonly number[];
  max: number;
  tone: "ok" | "warn" | "critical";
  label: string;
}) {
  const w = 180;
  const h = 44;
  const pad = 4;
  const usableH = h - pad * 2;
  const safeMax = max > 0 ? max : 100;

  const coords = values.map((v, i) => {
    const x = values.length > 1 ? (i / (values.length - 1)) * w : w;
    const clamped = Math.max(0, Math.min(v, safeMax));
    const y = h - pad - (clamped / safeMax) * usableH;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const polyline = coords.join(" ");
  const area = `0,${String(h - pad)} ${polyline} ${String(w)},${String(h - pad)}`;

  const strokeClass =
    tone === "critical"
      ? "stroke-primary"
      : tone === "warn"
        ? "stroke-amber-700 dark:stroke-amber-400"
        : "stroke-[#15803d] dark:stroke-[#4ade80]";
  const fillClass =
    tone === "critical"
      ? "fill-primary/15"
      : tone === "warn"
        ? "fill-amber-500/15"
        : "fill-[#15803d]/15 dark:fill-[#4ade80]/15";

  return (
    <svg
      viewBox={`0 0 ${String(w)} ${String(h)}`}
      preserveAspectRatio="none"
      className="h-11 w-full overflow-hidden"
      shapeRendering="geometricPrecision"
      role="img"
      aria-label={label}
    >
      <line
        x1={0}
        y1={h - pad}
        x2={w}
        y2={h - pad}
        className="stroke-border"
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
      />
      <polygon points={area} className={fillClass} />
      <polyline
        fill="none"
        points={polyline}
        className={strokeClass}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
});

type TelemetryTab = "metrics" | "logs" | "services";

const TELEMETRY_TABS: readonly {
  readonly id: TelemetryTab;
  readonly label: string;
  readonly Icon: typeof Activity;
}[] = [
  { id: "metrics", label: "Metrics", Icon: Activity },
  { id: "logs", label: "Loki logs", Icon: FileText },
  { id: "services", label: "Services", Icon: Server },
];

interface RootGameState {
  readonly mode: GameMode;
  readonly activeMissionId: MissionId;
  readonly sessions: Record<MissionId, MissionSessionState>;
}

type RootGameAction =
  | { readonly type: "SET_MODE"; readonly mode: GameMode }
  | { readonly type: "SELECT_MISSION"; readonly missionId: MissionId }
  | {
      readonly type: "MISSION_ACTION";
      readonly missionId: MissionId;
      readonly action: MissionAction;
    };

function createRootInitialState(): RootGameState {
  return {
    mode: "guided",
    activeMissionId: INCIDENT_SCENARIOS[0].id,
    sessions: createAllInitialSessions(),
  };
}

function rootGameReducer(
  state: RootGameState,
  action: RootGameAction
): RootGameState {
  switch (action.type) {
    case "SET_MODE":
      return { ...state, mode: action.mode };
    case "SELECT_MISSION":
      return { ...state, activeMissionId: action.missionId };
    case "MISSION_ACTION": {
      const targetScenario = getScenarioById(action.missionId);
      const currentSession = state.sessions[action.missionId];
      const nextSession = reduceMissionState(
        targetScenario,
        currentSession,
        action.action
      );
      return {
        ...state,
        sessions: {
          ...state.sessions,
          [action.missionId]: nextSession,
        },
      };
    }
  }
}

function getPhaseLabel(phase: IncidentPhase): {
  readonly symbol: string;
  readonly label: string;
} {
  switch (phase) {
    case "alert":
      return { symbol: "!", label: "Alert" };
    case "investigating":
      return { symbol: "?", label: "Investigating" };
    case "verifying":
      return { symbol: "~", label: "Verifying" };
    case "resolved":
      return { symbol: "✓", label: "Resolved" };
  }
}

function nodeToneClasses(
  tone: "ok" | "warn" | "critical",
  selected: boolean
): string {
  const base =
    tone === "critical"
      ? "border-primary/50 bg-accent/55 hover:border-primary"
      : tone === "warn"
        ? "border-amber-600/45 bg-amber-500/10 hover:border-amber-600 dark:border-amber-400/45"
        : "border-[#15803d]/40 bg-[#15803d]/10 hover:border-[#15803d] dark:border-[#4ade80]/35 dark:bg-[#4ade80]/10";

  return cn(
    base,
    selected &&
      "ring-2 ring-primary ring-offset-2 ring-offset-surface-elevated"
  );
}

function NodeIcon({ nodeId }: { nodeId: string }) {
  switch (nodeId) {
    case "visitor":
    case "ingress":
      return <Globe className="size-4 shrink-0" aria-hidden="true" />;
    case "gateway":
      return <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />;
    case "system-files":
    case "app-data":
      return <FolderArchive className="size-4 shrink-0" aria-hidden="true" />;
    case "runaway-logs":
      return <HardDrive className="size-4 shrink-0" aria-hidden="true" />;
    case "log-collector":
      return <FileText className="size-4 shrink-0" aria-hidden="true" />;
    case "memory-headroom":
      return <Cpu className="size-4 shrink-0" aria-hidden="true" />;
    default:
      return <Server className="size-4 shrink-0" aria-hidden="true" />;
  }
}

function MissionServiceRoom({
  scenario,
  session,
  isInteractive,
  animatePacket,
  stabilityStep,
  onInspectNode,
}: {
  scenario: IncidentScenario;
  session: MissionSessionState;
  isInteractive: boolean;
  animatePacket: boolean;
  stabilityStep: number;
  onInspectNode: (nodeId: string) => void;
}) {
  const isFixed =
    session.phase === "verifying" || session.phase === "resolved";
  const isResolved = session.phase === "resolved";

  if (scenario.id === "stuck-delivery-502") {
    const matchedPort8081 = session.appliedFixId === "fix-match-gateway";
    const deliveryTested =
      session.passedGateIds.includes("test-delivery") || isResolved;
    const appPortLabel = isFixed
      ? matchedPort8081
        ? "Door :8081"
        : "Door :8080"
      : "Door :8081";
    const gatewayPortLabel = isFixed
      ? matchedPort8081
        ? "Door :8081"
        : "Door :8080"
      : "Expects :8080";

    return (
      <div
        data-room="stuck-delivery"
        className="flex flex-col gap-4 rounded-xl border border-border bg-surface-subtle/75 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Service room · Request path
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-2.5 py-1 font-mono text-xs text-muted-foreground">
            <Cpu className="size-3.5 text-[#15803d] dark:text-[#4ade80]" aria-hidden="true" />
            <span>{scenario.distractorNote}</span>
          </span>
        </div>

        {/* Visual SVG packet corridor */}
        <div className="rounded-lg border border-border bg-surface-elevated px-3 py-2.5 sm:px-5">
          <div className="mx-auto w-full max-w-[420px]">
            <div className="mb-1 flex items-center justify-between gap-2 font-mono text-xs font-semibold text-muted-foreground">
              <span>Visitor</span>
              <span className="text-center">Gateway ({gatewayPortLabel})</span>
              <span className="text-right">App ({appPortLabel})</span>
            </div>
            <svg
              viewBox="0 0 420 44"
              className="h-11 w-full max-w-full overflow-visible"
            role="img"
            aria-label={
              deliveryTested
                ? "Packet path: test delivery travels smoothly from Visitor through Gateway to App (200 OK)"
                : isFixed
                  ? "Packet path: door numbers match, ready for test delivery from Visitor through Gateway to App"
                  : "Packet path: request travels from Visitor to Gateway and stops before App due to door mismatch"
            }
          >
            {/* Visitor -> Gateway line (healthy) */}
            <line
              x1="28"
              y1="22"
              x2="196"
              y2="22"
              className="stroke-[#15803d] dark:stroke-[#4ade80]"
              strokeWidth="3.5"
              strokeLinecap="round"
            />

            {/* Gateway -> App line */}
            {isFixed ? (
              <line
                x1="224"
                y1="22"
                x2="392"
                y2="22"
                className="stroke-[#15803d] dark:stroke-[#4ade80]"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            ) : (
              <>
                <line
                  x1="224"
                  y1="22"
                  x2="296"
                  y2="22"
                  className="stroke-primary"
                  strokeWidth="3.5"
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                />
                <line
                  x1="328"
                  y1="22"
                  x2="392"
                  y2="22"
                  className="stroke-border-strong"
                  strokeWidth="3"
                  strokeDasharray="4 6"
                  strokeLinecap="round"
                />
                <circle
                  cx="312"
                  cy="22"
                  r="11"
                  className="fill-accent stroke-primary"
                  strokeWidth="2.5"
                />
                <text
                  x="312"
                  y="26"
                  textAnchor="middle"
                  className="fill-accent-foreground font-mono text-[12px] font-bold"
                >
                  !
                </text>
              </>
            )}

            {/* Endpoints */}
            <circle
              cx="28"
              cy="22"
              r="10"
              className="fill-surface-subtle stroke-[#15803d] dark:stroke-[#4ade80]"
              strokeWidth="2.5"
            />
            <circle
              cx="210"
              cy="22"
              r="10"
              className="fill-surface-subtle stroke-[#15803d] dark:stroke-[#4ade80]"
              strokeWidth="2.5"
            />
            <circle
              cx="392"
              cy="22"
              r="10"
              className={
                isFixed
                  ? "fill-surface-subtle stroke-[#15803d] dark:stroke-[#4ade80]"
                  : "fill-accent stroke-primary"
              }
              strokeWidth="2.5"
            />

            {/* Animated or static packet */}
            {deliveryTested ? (
              <motion.g
                initial={{ x: animatePacket ? 28 : 392 }}
                animate={
                  animatePacket ? { x: [28, 210, 392] } : { x: 392 }
                }
                transition={
                  animatePacket
                    ? { duration: 1.4, repeat: Infinity, repeatDelay: 0.9, ease: "easeInOut" }
                    : { duration: 0 }
                }
              >
                <rect
                  x="-15"
                  y="11"
                  width="30"
                  height="22"
                  rx="7"
                  className="fill-[#15803d] dark:fill-[#4ade80]"
                />
                <text
                  x="0"
                  y="26"
                  textAnchor="middle"
                  className="fill-white font-mono text-[11px] font-bold dark:fill-[#121316]"
                >
                  OK
                </text>
              </motion.g>
            ) : isFixed ? (
              <g transform="translate(210, 22)">
                <rect
                  x="-16"
                  y="-11"
                  width="32"
                  height="22"
                  rx="7"
                  className="fill-[#15803d] dark:fill-[#4ade80]"
                />
                <text
                  x="0"
                  y="4"
                  textAnchor="middle"
                  className="fill-white font-mono text-[11px] font-bold dark:fill-[#121316]"
                >
                  GO
                </text>
              </g>
            ) : (
              <motion.g
                initial={{ x: animatePacket ? 28 : 278 }}
                animate={
                  animatePacket ? { x: [28, 210, 278] } : { x: 278 }
                }
                transition={
                  animatePacket
                    ? { duration: 1.5, repeat: Infinity, repeatDelay: 0.7, ease: "easeOut" }
                    : { duration: 0 }
                }
              >
                <rect
                  x="-17"
                  y="11"
                  width="34"
                  height="22"
                  rx="7"
                  className="fill-primary"
                />
                <text
                  x="0"
                  y="26"
                  textAnchor="middle"
                  className="fill-primary-foreground font-mono text-[11px] font-bold"
                >
                  502
                </text>
              </motion.g>
            )}
          </svg>
          </div>
        </div>

        {/* Interactive Node Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {scenario.roomNodes.map((node) => {
            const discovered = session.discoveredNodeIds.includes(node.id);
            const selected = session.selectedNodeId === node.id;
            const hintTarget =
              session.hintLevel === 2 && scenario.hintTargetNodeId === node.id;

            const tone = isFixed
              ? "ok"
              : node.brokenTone;

            const badgeText = isResolved
              ? node.resolvedStatusLabel
              : isFixed
                ? node.fixedStatusLabel
                : node.brokenStatusLabel;

            return (
              <button
                key={node.id}
                type="button"
                data-room-node={node.id}
                data-discovered={discovered ? "true" : "false"}
                aria-pressed={selected}
                onClick={() => {
                  onInspectNode(node.id);
                }}
                className={cn(
                  "flex min-h-16 flex-col items-start justify-between gap-2 rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-elevated",
                  nodeToneClasses(tone, selected || hintTarget),
                  !isInteractive &&
                    node.id === "app" &&
                    "ring-2 ring-primary/65 ring-offset-2 ring-offset-surface-subtle"
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                    <NodeIcon nodeId={node.id} />
                    <span>{node.plainLabel}</span>
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-xs font-semibold",
                      tone === "critical"
                        ? "bg-primary text-primary-foreground"
                        : tone === "warn"
                          ? "bg-amber-500/20 text-amber-900 dark:text-amber-300"
                          : "bg-[#15803d]/15 text-[#166534] dark:bg-[#4ade80]/15 dark:text-[#4ade80]"
                    )}
                  >
                    <span aria-hidden="true">
                      {tone === "critical" ? "!" : tone === "warn" ? "~" : "✓"}
                    </span>
                    <span>{badgeText}</span>
                  </span>
                </div>

                <div className="flex w-full items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-mono">{node.techLabel}</span>
                  <span className="font-semibold text-foreground">
                    {discovered ? "Checked ✓" : "Tap to check"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (scenario.id === "disk-full-99") {
    const diskPercent = isFixed ? 38 : 99;
    const logTestSent =
      session.passedGateIds.includes("send-test-log") || isResolved;

    return (
      <div
        data-room="storage-cabinet"
        className="flex flex-col gap-4 rounded-xl border border-border bg-surface-subtle/75 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Storage cabinet · /dev/vda1 (80 GB)
          </span>
          <span
            data-disk-usage={String(diskPercent)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold",
              isFixed
                ? "border-[#15803d]/40 bg-[#15803d]/10 text-[#166534] dark:border-[#4ade80]/40 dark:text-[#4ade80]"
                : "border-primary/45 bg-accent text-accent-foreground"
            )}
          >
            <span aria-hidden="true">{isFixed ? "✓" : "!"}</span>
            <span>
              {isFixed
                ? "38% used · 49.6 GB free"
                : "99% full · 420 MB free"}
            </span>
          </span>
        </div>

        {/* Visual Storage Capacity Meter */}
        <div className="rounded-lg border border-border bg-surface-elevated p-3">
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Cabinet space used</span>
            <span className="font-mono tabular-nums text-foreground">
              {String(diskPercent)}% / 100%
            </span>
          </div>
          <div
            className="h-3.5 w-full overflow-hidden rounded-full bg-surface-subtle ring-1 ring-border"
            aria-hidden="true"
          >
            <div
              className={cn(
                "h-full w-full origin-left transition-transform duration-300 ease-out",
                isFixed
                  ? "bg-[#15803d] dark:bg-[#4ade80]"
                  : "bg-primary"
              )}
              style={{
                transform: `translate3d(0, 0, 0) scaleX(${String(diskPercent / 100)})`,
                willChange: "transform",
              }}
            />
          </div>
        </div>

        {/* 4 Tappable Compartments */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {scenario.roomNodes.map((node) => {
            const discovered = session.discoveredNodeIds.includes(node.id);
            const selected = session.selectedNodeId === node.id;
            const hintTarget =
              session.hintLevel === 2 && scenario.hintTargetNodeId === node.id;

            const tone = isFixed ? "ok" : node.brokenTone;
            const badgeText =
              node.id === "log-collector" && logTestSent
                ? "Receiving ✓"
                : isResolved
                  ? node.resolvedStatusLabel
                  : isFixed
                    ? node.fixedStatusLabel
                    : node.brokenStatusLabel;

            const fillPct =
              node.id === "system-files"
                ? 18
                : node.id === "app-data"
                  ? 20
                  : node.id === "runaway-logs"
                    ? isFixed
                      ? 8
                      : 92
                    : logTestSent
                      ? 100
                      : isFixed
                        ? 65
                        : 12;

            return (
              <button
                key={node.id}
                type="button"
                data-room-node={node.id}
                data-discovered={discovered ? "true" : "false"}
                aria-pressed={selected}
                onClick={() => {
                  onInspectNode(node.id);
                }}
                className={cn(
                  "flex min-h-24 flex-col justify-between gap-2.5 rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-elevated",
                  nodeToneClasses(tone, selected || hintTarget),
                  !isInteractive &&
                    node.id === "runaway-logs" &&
                    "ring-2 ring-primary/65 ring-offset-2 ring-offset-surface-subtle"
                )}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <NodeIcon nodeId={node.id} />
                    <span>{node.plainLabel}</span>
                  </span>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono text-xs font-semibold",
                      tone === "critical"
                        ? "bg-primary text-primary-foreground"
                        : tone === "warn"
                          ? "bg-amber-500/20 text-amber-900 dark:text-amber-300"
                          : "bg-[#15803d]/15 text-[#166534] dark:bg-[#4ade80]/15 dark:text-[#4ade80]"
                    )}
                  >
                    <span aria-hidden="true">
                      {tone === "critical" ? "!" : tone === "warn" ? "~" : "✓"}
                    </span>
                    <span>{badgeText}</span>
                  </span>
                </div>

                {/* Compartment mini fill bar */}
                <div
                  className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated ring-1 ring-border/70"
                  aria-hidden="true"
                >
                  <div
                    className={cn(
                      "h-full w-full origin-left transition-transform duration-300 ease-out",
                      tone === "critical"
                        ? "bg-primary"
                        : tone === "warn"
                          ? "bg-amber-600 dark:bg-amber-400"
                          : "bg-[#15803d] dark:bg-[#4ade80]"
                    )}
                    style={{
                      transform: `translate3d(0, 0, 0) scaleX(${String(fillPct / 100)})`,
                    }}
                  />
                </div>

                <div className="flex w-full items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-mono">
                    {node.id === "runaway-logs" && isFixed
                      ? "/var/log · 1.2GB"
                      : node.techLabel}
                  </span>
                  <span className="font-semibold text-foreground">
                    {discovered ? "Checked ✓" : "Tap"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Mission 3: Memory Meter + Restarting App
  const raisedCap = session.appliedFixId === "fix-memory-limit";
  const capLabel = raisedCap ? "1 GiB cap (42% used)" : "256 MiB cap";

  return (
    <div
      data-room="memory-meter"
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface-subtle/75 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Memory room · App vs. Host headroom
        </span>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold",
            isFixed
              ? "border-[#15803d]/40 bg-[#15803d]/10 text-[#166534] dark:border-[#4ade80]/40 dark:text-[#4ade80]"
              : "border-primary/45 bg-accent text-accent-foreground"
          )}
        >
          <span aria-hidden="true">{isFixed ? "✓" : "!"}</span>
          <span>
            {isFixed
              ? `${capLabel} · 0 restarts`
              : "98% of 256 MiB cap · Exit 137 loop"}
          </span>
        </span>
      </div>

      {/* Sawtooth vs Steady Memory SVG */}
      <div className="rounded-lg border border-border bg-surface-elevated p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-foreground">
            {isFixed
              ? "App memory line (steady below ceiling)"
              : "App memory sawtooth (hits 256 MiB cap and crashes)"}
          </span>
          <span className="font-mono text-muted-foreground">
            Host RAM free: {raisedCap ? "4.1 GiB" : "4.8 GiB"} / 8.0 GiB
          </span>
        </div>

        <svg
          viewBox="0 0 600 92"
          className="h-20 w-full max-w-full overflow-visible"
          role="img"
          aria-label={
            isFixed
              ? "Steady green memory usage line comfortably below the container memory limit"
              : "Sawtooth memory usage hitting the 256 MiB ceiling repeatedly and crashing with Out Of Memory"
          }
        >
          {/* Ceiling line */}
          <line
            x1="12"
            y1="20"
            x2="588"
            y2="20"
            className="stroke-border-strong"
            strokeWidth="1.5"
            strokeDasharray="6 4"
          />
          <text
            x="588"
            y="14"
            textAnchor="end"
            className="fill-muted-foreground font-mono text-[10px] font-semibold"
          >
            Limit: {raisedCap ? "1 GiB" : "256 MiB"}
          </text>

          {isFixed ? (
            <polyline
              fill="none"
              points="16,58 96,54 176,56 256,55 336,54 416,56 496,55 584,54"
              className="stroke-[#15803d] dark:stroke-[#4ade80]"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <>
              <polyline
                fill="none"
                points="16,74 140,22 145,76 280,22 285,76 420,22 425,76 555,22 560,76"
                className="stroke-primary"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {[140, 280, 420, 555].map((cx) => (
                <circle
                  key={cx}
                  cx={cx}
                  cy="22"
                  r="4.5"
                  className="fill-primary"
                />
              ))}
            </>
          )}
        </svg>

        {stabilityStep > 0 && !isResolved ? (
          <div className="mt-2 flex items-center gap-2 rounded-md border border-[#15803d]/35 bg-[#15803d]/10 px-2.5 py-1.5 font-mono text-xs text-[#166534] dark:border-[#4ade80]/35 dark:text-[#4ade80]">
            <span>Stability watch: check {String(stabilityStep)} / 3 steady…</span>
          </div>
        ) : null}
      </div>

      {/* 3 Interactive Nodes */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {scenario.roomNodes.map((node) => {
          const discovered = session.discoveredNodeIds.includes(node.id);
          const selected = session.selectedNodeId === node.id;
          const hintTarget =
            session.hintLevel === 2 && scenario.hintTargetNodeId === node.id;

          const tone = isFixed ? "ok" : node.brokenTone;
          const badgeText = isResolved
            ? node.resolvedStatusLabel
            : isFixed
              ? node.fixedStatusLabel
              : node.brokenStatusLabel;

          return (
            <button
              key={node.id}
              type="button"
              data-room-node={node.id}
              data-discovered={discovered ? "true" : "false"}
              aria-pressed={selected}
              onClick={() => {
                onInspectNode(node.id);
              }}
              className={cn(
                "flex min-h-16 flex-col items-start justify-between gap-2 rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-elevated",
                nodeToneClasses(tone, selected || hintTarget),
                !isInteractive &&
                  node.id === "app-restarting" &&
                  "ring-2 ring-primary/65 ring-offset-2 ring-offset-surface-subtle"
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                  <NodeIcon nodeId={node.id} />
                  <span>{node.plainLabel}</span>
                </span>
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono text-xs font-semibold",
                    tone === "critical"
                      ? "bg-primary text-primary-foreground"
                      : tone === "warn"
                        ? "bg-amber-500/20 text-amber-900 dark:text-amber-300"
                        : "bg-[#15803d]/15 text-[#166534] dark:bg-[#4ade80]/15 dark:text-[#4ade80]"
                  )}
                >
                  <span aria-hidden="true">
                    {tone === "critical" ? "!" : tone === "warn" ? "~" : "✓"}
                  </span>
                  <span>{badgeText}</span>
                </span>
              </div>

              <div className="flex w-full items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="font-mono">
                  {node.id === "memory-headroom" && raisedCap
                    ? "1 GiB cap / 4.1 GiB free"
                    : node.id === "app-restarting" && isFixed
                      ? "api · 0 restarts"
                      : node.techLabel}
                </span>
                <span className="font-semibold text-foreground">
                  {discovered ? "Checked ✓" : "Tap to check"}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DebriefCard({
  scenario,
  session,
  mode,
  bestScore,
  hasNextMission,
  onReplay,
  onNextMission,
  onOpenOpsMode,
}: {
  scenario: IncidentScenario;
  session: MissionSessionState;
  mode: GameMode;
  bestScore: number;
  hasNextMission: boolean;
  onReplay: () => void;
  onNextMission: () => void;
  onOpenOpsMode: () => void;
}) {
  const score = computeMissionScore(scenario, session);
  const chosenRepair = scenario.repairActions.find(
    (r) => r.id === session.appliedFixId
  );

  return (
    <div
      data-debrief={scenario.id}
      className="flex flex-col gap-5 rounded-2xl border border-[#15803d]/40 bg-[#15803d]/10 p-5 sm:p-6 dark:border-[#4ade80]/35 dark:bg-[#4ade80]/10"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#15803d]/45 bg-[#15803d] px-3 py-1 text-xs font-semibold text-white dark:border-[#4ade80]/45 dark:bg-[#4ade80] dark:text-[#121316]">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            <span>{scenario.debrief.badgeLabel}</span>
          </div>
          <h3 className="m-0 mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            {mode === "guided" ? scenario.plainTitle : scenario.title} — Handover
          </h3>
        </div>

        <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5">
          <Trophy
            className="size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <div className="flex flex-col">
            <span
              data-score-total={String(score.total)}
              className="font-mono text-sm font-bold tabular-nums text-foreground"
            >
              {String(score.total)} / 100 pts
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              Best: {String(Math.max(bestScore, score.total))} / 100
            </span>
          </div>
        </div>
      </div>

      {/* 100-point rubric breakdown */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg border border-border bg-surface-elevated p-2.5 font-mono text-xs">
          <div className="text-muted-foreground">Verified recovery</div>
          <div className="mt-0.5 font-semibold text-foreground">
            {String(score.verifiedRestoration)} / 40
          </div>
        </div>
        <div className="rounded-lg border border-border bg-surface-elevated p-2.5 font-mono text-xs">
          <div className="text-muted-foreground">Required evidence</div>
          <div className="mt-0.5 font-semibold text-foreground">
            {String(score.requiredEvidence)} / 30
          </div>
        </div>
        <div className="rounded-lg border border-border bg-surface-elevated p-2.5 font-mono text-xs">
          <div className="text-muted-foreground">Safe repair</div>
          <div className="mt-0.5 font-semibold text-foreground">
            {String(score.safeRepair)} / 20
          </div>
        </div>
        <div className="rounded-lg border border-border bg-surface-elevated p-2.5 font-mono text-xs">
          <div className="text-muted-foreground">No hints</div>
          <div className="mt-0.5 font-semibold text-foreground">
            {String(score.noHints)} / 10
          </div>
        </div>
      </div>

      {/* Handover facts */}
      <dl className="m-0 grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface-elevated p-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Root cause
          </dt>
          <dd className="m-0 mt-1 text-foreground">
            {scenario.debrief.rootCause}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            User impact
          </dt>
          <dd className="m-0 mt-1 text-foreground">
            {scenario.debrief.userImpact}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Evidence used ({String(score.evidenceCollectedCount)}/
            {String(score.evidenceTargetCount)} key)
          </dt>
          <dd className="m-0 mt-1 text-foreground">
            {session.clueSummaries.length > 0
              ? session.clueSummaries
                  .map((c) => (mode === "guided" ? c.plain : c.ops))
                  .join(" ")
              : "Resolved without inspecting nodes first."}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Repair applied
          </dt>
          <dd className="m-0 mt-1 text-foreground">
            {chosenRepair?.debriefRepairText ?? "Applied verified fix."}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Verification
          </dt>
          <dd className="m-0 mt-1 text-foreground">
            {scenario.debrief.verificationSummary}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Prevention idea
          </dt>
          <dd className="m-0 mt-1 text-foreground">
            {scenario.debrief.preventionIdea}
          </dd>
        </div>
      </dl>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onNextMission}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-elevated"
        >
          <span>{hasNextMission ? "Next mission" : "Back to Mission 1"}</span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onReplay}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border-strong bg-surface-elevated px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-elevated"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          <span>Replay</span>
        </button>

        {mode === "guided" ? (
          <button
            type="button"
            onClick={onOpenOpsMode}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border-strong bg-surface-subtle px-4 font-mono text-xs font-semibold text-foreground transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-elevated"
          >
            <Terminal className="size-4 text-primary" aria-hidden="true" />
            <span>Open Ops mode</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function CommandGameSection() {
  const reducedMotion = usePrefersReducedMotion();
  const isPageVisible = useSyncExternalStore(
    subscribeVisibility,
    getVisibilitySnapshot,
    getVisibilityServerSnapshot
  );

  const [game, dispatch] = useReducer(
    rootGameReducer,
    undefined,
    createRootInitialState
  );

  const [telemetryTab, setTelemetryTab] = useState<TelemetryTab>("metrics");
  const [showOpsHint, setShowOpsHint] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [isInView, setIsInView] = useState(true);
  const [tickCount, setTickCount] = useState(HISTORY_LEN);
  const [bestScores, setBestScores] = useState<Partial<Record<MissionId, number>>>({});
  const [stabilityWatch, setStabilityWatch] = useState<{
    readonly active: boolean;
    readonly step: number;
  }>({ active: false, step: 0 });

  const scenario = getScenarioById(game.activeMissionId);
  const session = game.sessions[scenario.id];
  const isHealthy =
    session.phase === "verifying" || session.phase === "resolved";
  const scenarioIdx = INCIDENT_SCENARIOS.findIndex((s) => s.id === scenario.id);
  const hasNextMission = scenarioIdx >= 0 && scenarioIdx + 1 < INCIDENT_SCENARIOS.length;

  const sectionRef = useRef<HTMLElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const commandHistoryRef = useRef<string[]>([]);
  const historyCursorRef = useRef(-1);
  const stabilityTimersRef = useRef<number[]>([]);
  const activeContextRef = useRef<{ missionId: MissionId; version: number }>({
    missionId: scenario.id,
    version: session.version,
  });
  const tabRefs = useRef<Record<TelemetryTab, HTMLButtonElement | null>>({
    metrics: null,
    logs: null,
    services: null,
  });

  useEffect(() => {
    activeContextRef.current = {
      missionId: scenario.id,
      version: session.version,
    };
  }, [scenario.id, session.version]);

  // Hydrate local best scores safely in useEffect (zero SSR mismatch)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null) return;
      const clean: Partial<Record<MissionId, number>> = {};
      for (const s of INCIDENT_SCENARIOS) {
        const val = (parsed as Record<string, unknown>)[s.id];
        if (typeof val === "number" && Number.isFinite(val)) {
          clean[s.id] = val;
        }
      }
      setBestScores(clean);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Save best score whenever a mission reaches resolved
  useEffect(() => {
    if (session.phase !== "resolved") return;
    const score = computeMissionScore(scenario, session).total;
    setBestScores((prev) => {
      const existing = prev[scenario.id] ?? 0;
      if (score <= existing) return prev;
      const next = { ...prev, [scenario.id]: score };
      try {
        window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, [scenario, session]);

  const clearStabilityTimers = () => {
    for (const id of stabilityTimersRef.current) {
      window.clearTimeout(id);
    }
    stabilityTimersRef.current = [];
    setStabilityWatch({ active: false, step: 0 });
  };

  useEffect(() => {
    return () => {
      for (const id of stabilityTimersRef.current) {
        window.clearTimeout(id);
      }
    };
  }, []);

  // Pause telemetry and SVG packet loops when section is offscreen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsInView(entry.isIntersecting);
      },
      { threshold: 0 }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  // Deterministic Ops telemetry ticker — paused in Guided mode, offscreen, hidden tab, or reduced motion
  useEffect(() => {
    if (
      game.mode !== "ops" ||
      !isInView ||
      !isPageVisible ||
      reducedMotion ||
      session.phase === "resolved"
    ) {
      return;
    }

    const id = window.setInterval(() => {
      setTickCount((prev) => prev + 1);
    }, 1200);

    return () => {
      window.clearInterval(id);
    };
  }, [game.mode, isInView, isPageVisible, reducedMotion, session.phase]);

  const series = (() => {
    const base = buildDeterministicSeries(scenario, isHealthy, HISTORY_LEN);
    if (tickCount <= HISTORY_LEN) return base;
    const offset = tickCount - HISTORY_LEN;
    const updated: Record<string, number[]> = {};
    scenario.metrics.forEach((metric, mIdx) => {
      const pts: number[] = [];
      for (let i = 0; i < HISTORY_LEN; i += 1) {
        pts.push(
          sampleMetricDeterministic(metric, isHealthy, i + offset, mIdx * 3)
        );
      }
      updated[metric.id] = pts;
    });
    return updated;
  })();

  const handleMissionSelect = (missionId: MissionId) => {
    if (missionId === scenario.id) return;
    clearStabilityTimers();
    setInputValue("");
    setShowOpsHint(false);
    historyCursorRef.current = -1;
    dispatch({ type: "SELECT_MISSION", missionId });
  };

  const handleResetMission = () => {
    clearStabilityTimers();
    setInputValue("");
    setShowOpsHint(false);
    historyCursorRef.current = -1;
    dispatch({
      type: "MISSION_ACTION",
      missionId: scenario.id,
      action: { type: "RESET" },
    });
  };

  const triggerPassGate = (gateId: string) => {
    if (
      scenario.id === "oom-restart-loop" &&
      gateId === "stability-watch" &&
      session.phase === "verifying" &&
      !session.passedGateIds.includes(gateId) &&
      !reducedMotion
    ) {
      if (stabilityWatch.active) return;
      clearStabilityTimers();
      const targetMission = scenario.id;
      const targetVersion = session.version;
      setStabilityWatch({ active: true, step: 1 });

      const t1 = window.setTimeout(() => {
        if (
          activeContextRef.current.missionId !== targetMission ||
          activeContextRef.current.version !== targetVersion
        ) {
          return;
        }
        setStabilityWatch({ active: true, step: 2 });
      }, 220);

      const t2 = window.setTimeout(() => {
        if (
          activeContextRef.current.missionId !== targetMission ||
          activeContextRef.current.version !== targetVersion
        ) {
          return;
        }
        setStabilityWatch({ active: true, step: 3 });
      }, 440);

      const t3 = window.setTimeout(() => {
        if (
          activeContextRef.current.missionId !== targetMission ||
          activeContextRef.current.version !== targetVersion
        ) {
          return;
        }
        setStabilityWatch({ active: false, step: 0 });
        dispatch({
          type: "MISSION_ACTION",
          missionId: targetMission,
          action: { type: "PASS_GATE", gateId },
        });
      }, 650);

      stabilityTimersRef.current = [t1, t2, t3];
      return;
    }

    dispatch({
      type: "MISSION_ACTION",
      missionId: scenario.id,
      action: { type: "PASS_GATE", gateId },
    });
  };

  const handleTypedCommandSubmit = (
    event: React.SyntheticEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed) return;

    const history = commandHistoryRef.current;
    if (history[history.length - 1] !== trimmed) {
      history.push(trimmed);
      if (history.length > 30) {
        history.shift();
      }
    }
    historyCursorRef.current = -1;
    setInputValue("");

    if (trimmed.toLowerCase() === "reset") {
      handleResetMission();
      return;
    }

    dispatch({
      type: "MISSION_ACTION",
      missionId: scenario.id,
      action: { type: "RUN_TYPED_COMMAND", rawCommand: trimmed },
    });
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const history = commandHistoryRef.current;
    if (history.length === 0) return;

    if (event.key === "ArrowUp") {
      event.preventDefault();
      const nextCursor =
        historyCursorRef.current === -1
          ? history.length - 1
          : Math.max(0, historyCursorRef.current - 1);
      historyCursorRef.current = nextCursor;
      setInputValue(history[nextCursor] ?? "");
    } else if (event.key === "ArrowDown") {
      if (historyCursorRef.current === -1) return;
      event.preventDefault();
      const nextCursor = historyCursorRef.current + 1;
      if (nextCursor >= history.length) {
        historyCursorRef.current = -1;
        setInputValue("");
      } else {
        historyCursorRef.current = nextCursor;
        setInputValue(history[nextCursor] ?? "");
      }
    }
  };

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % TELEMETRY_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + TELEMETRY_TABS.length) % TELEMETRY_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TELEMETRY_TABS.length - 1;
    }

    if (nextIndex === null) return;
    const nextTab = TELEMETRY_TABS[nextIndex];
    if (!nextTab) return;

    event.preventDefault();
    setTelemetryTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  };

  const phaseMeta = getPhaseLabel(session.phase);
  const selectedNode = scenario.roomNodes.find(
    (node) => node.id === session.selectedNodeId
  );
  const solvedMissionsCount = INCIDENT_SCENARIOS.filter(
    (item) => game.sessions[item.id].phase === "resolved"
  ).length;
  const animateVisuals = !reducedMotion && isInView && isPageVisible;

  return (
    <section
      ref={sectionRef}
      id="play"
      aria-labelledby="play-heading"
      tabIndex={-1}
      className="scroll-mt-24 outline-none"
    >
      <div className="content-width">
        {/* Section Heading & Mission Selector */}
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <p className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider text-accent-foreground">
              On Call · Interactive mission
            </p>
            <h2
              id="play-heading"
              className="m-0 text-[clamp(2.25rem,4vw,3.75rem)] font-[680] leading-[1.08] tracking-[-0.055em] text-balance text-foreground"
            >
              Debug a live <em>incident.</em>
            </h2>
            <p className="mt-4 mb-0 text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
              {game.mode === "guided"
                ? "Tap through the room to find what stopped working, apply a safe fix, and test the recovery."
                : "Inspect host telemetry, read Loki logs, run diagnostic commands, and verify both recovery checks."}
            </p>
          </div>

          <div
            role="group"
            aria-label="Choose mission"
            className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-surface-subtle p-1.5"
          >
            {INCIDENT_SCENARIOS.map((item) => {
              const active = item.id === scenario.id;
              const done = game.sessions[item.id].phase === "resolved";
              return (
                <button
                  key={item.id}
                  type="button"
                  data-mission-tab={item.id}
                  aria-pressed={active}
                  onClick={() => {
                    handleMissionSelect(item.id);
                  }}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-elevated",
                    active
                      ? "bg-surface-elevated text-foreground shadow-xs ring-1 ring-border-strong"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{item.shortTabLabel}</span>
                  {done ? (
                    <span
                      aria-label="completed"
                      className="inline-flex items-center text-[#15803d] dark:text-[#4ade80]"
                    >
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Card */}
        <div className="mt-8 overflow-hidden rounded-2xl border border-border bg-surface-elevated/90 shadow-sm">
          {/* Card Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-subtle/80 px-4 py-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span
                data-phase={session.phase}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono font-semibold",
                  session.phase === "resolved"
                    ? "border-[#15803d]/40 bg-[#15803d]/10 text-[#166534] dark:border-[#4ade80]/40 dark:bg-[#4ade80]/10 dark:text-[#4ade80]"
                    : session.phase === "verifying"
                      ? "border-amber-600/40 bg-amber-500/15 text-amber-900 dark:border-amber-400/40 dark:text-amber-300"
                      : "border-primary/45 bg-accent text-accent-foreground"
                )}
              >
                {session.phase === "resolved" ? (
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                ) : session.phase === "verifying" ? (
                  <ShieldCheck className="size-3.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="size-3.5" aria-hidden="true" />
                )}
                <span aria-hidden="true">{phaseMeta.symbol}</span>
                <span>{phaseMeta.label}</span>
              </span>

              <span className="font-semibold text-foreground">
                {scenario.numberLabel} ·{" "}
                {game.mode === "guided" ? scenario.plainTitle : scenario.title}
              </span>
              {game.mode === "ops" ? (
                <span className="font-mono text-muted-foreground">
                  ({scenario.host})
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {solvedMissionsCount > 0 ? (
                <span className="hidden font-mono text-xs text-muted-foreground sm:inline">
                  {String(solvedMissionsCount)}/{String(INCIDENT_SCENARIOS.length)}{" "}
                  done
                </span>
              ) : null}

              {/* Guided / Ops Mode Switch */}
              <div
                role="group"
                aria-label="View mode"
                className="inline-flex items-center rounded-xl border border-border bg-surface-elevated p-0.5"
              >
                <button
                  type="button"
                  data-mode-btn="guided"
                  aria-pressed={game.mode === "guided"}
                  onClick={() => {
                    dispatch({ type: "SET_MODE", mode: "guided" });
                  }}
                  className={cn(
                    "inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    reducedMotion && "transition-none",
                    game.mode === "guided"
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Guided
                </button>
                <button
                  type="button"
                  data-mode-btn="ops"
                  aria-pressed={game.mode === "ops"}
                  onClick={() => {
                    dispatch({ type: "SET_MODE", mode: "ops" });
                  }}
                  className={cn(
                    "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 font-mono text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    reducedMotion && "transition-none",
                    game.mode === "ops"
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Terminal className="size-3.5" aria-hidden="true" />
                  <span>Ops</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleResetMission}
                aria-label={`Reset ${scenario.numberLabel}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border-strong bg-surface-elevated px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-elevated"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {game.mode === "guided" ? (
            /* ==================== GUIDED PLAY ==================== */
            <div className="flex flex-col gap-5 p-4 sm:p-6">
              {/* Clear 3-step progress strip — NO timers or scores on play screen */}
              <div
                aria-label="Mission progress"
                className="flex flex-wrap items-center justify-between gap-3"
              >
                <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0 text-xs font-semibold">
                  {(() => {
                    const requiredFoundCount =
                      scenario.requiredEvidenceIds.filter((id) =>
                        session.evidenceIds.includes(id)
                      ).length;
                    const findDone =
                      session.phase === "verifying" ||
                      session.phase === "resolved" ||
                      requiredFoundCount >= scenario.minRequiredEvidenceCount;
                    const fixDone =
                      session.phase === "verifying" ||
                      session.phase === "resolved";
                    const testDone = session.phase === "resolved";

                    return (
                      [
                        {
                          key: "find",
                          label: "1. Find it",
                          done: findDone,
                          current: session.started && !findDone,
                        },
                        {
                          key: "fix",
                          label: "2. Fix it",
                          done: fixDone,
                          current: session.started && findDone && !fixDone,
                        },
                        {
                          key: "test",
                          label: "3. Test it",
                          done: testDone,
                          current: session.phase === "verifying",
                        },
                      ] as const
                    ).map((step, idx) => (
                      <li key={step.key} className="inline-flex items-center gap-2">
                        {idx > 0 ? (
                          <span
                            aria-hidden="true"
                            className="text-muted-foreground"
                          >
                            →
                          </span>
                        ) : null}
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1",
                            step.done
                              ? "border-[#15803d]/40 bg-[#15803d]/10 text-[#166534] dark:border-[#4ade80]/40 dark:text-[#4ade80]"
                              : step.current
                                ? "border-primary bg-accent text-accent-foreground"
                                : "border-border bg-surface-subtle text-muted-foreground"
                          )}
                        >
                          {step.done ? (
                            <Check className="size-3.5" aria-hidden="true" />
                          ) : null}
                          <span>{step.label}</span>
                        </span>
                      </li>
                    ));
                  })()}
                </ol>

                {session.started && session.phase !== "resolved" ? (
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({
                        type: "MISSION_ACTION",
                        missionId: scenario.id,
                        action: { type: "REQUEST_HINT" },
                      });
                    }}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface-subtle px-3 text-xs font-semibold text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Lightbulb className="size-3.5" aria-hidden="true" />
                    <span>
                      {session.hintLevel === 0
                        ? "Need a hint?"
                        : session.hintLevel === 1
                          ? "Show exact node"
                          : "Hint shown"}
                    </span>
                  </button>
                ) : null}
              </div>

              {/* Guide Strip with Shubarna's Avatar */}
              <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface-subtle p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3 sm:items-center">
                  <Image
                    src="/logo.png"
                    alt=""
                    width={40}
                    height={40}
                    aria-hidden="true"
                    className="size-10 shrink-0 rounded-full border border-border bg-surface-elevated object-contain p-1"
                  />
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-accent-foreground">
                      Shubarna · Guide
                    </div>
                    <p
                      role="status"
                      aria-live="polite"
                      className="m-0 mt-0.5 text-sm font-medium leading-snug text-foreground sm:text-base"
                    >
                      {session.guideLine}
                    </p>
                  </div>
                </div>

                {!session.started ? (
                  <button
                    type="button"
                    data-start-mission={scenario.id}
                    onClick={() => {
                      dispatch({
                        type: "MISSION_ACTION",
                        missionId: scenario.id,
                        action: { type: "START_GUIDED" },
                      });
                    }}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-elevated"
                  >
                    <Play className="size-4" aria-hidden="true" />
                    <span>Help the server</span>
                  </button>
                ) : null}
              </div>

              {/* Interactive Visual Room */}
              <MissionServiceRoom
                scenario={scenario}
                session={session}
                isInteractive={session.started}
                animatePacket={animateVisuals}
                stabilityStep={stabilityWatch.step}
                onInspectNode={(nodeId) => {
                  dispatch({
                    type: "MISSION_ACTION",
                    missionId: scenario.id,
                    action: { type: "INSPECT_NODE", nodeId },
                  });
                }}
              />

              {/* Selected Node Plain-Language + Optional Technical Detail */}
              {session.started && selectedNode ? (
                <div
                  data-node-detail={selectedNode.id}
                  className="flex flex-col gap-1.5 rounded-xl border border-border bg-surface-subtle/60 p-3.5 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">
                      What {selectedNode.plainLabel} shows:
                    </span>
                    <span className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 font-mono text-xs text-muted-foreground">
                      Ops: {selectedNode.opsEquivalent}
                    </span>
                  </div>
                  <p className="m-0 text-foreground">
                    {selectedNode.plainSummary}
                  </p>
                </div>
              ) : null}

              {/* Discovered Clues + Guided Fix & Test Controls */}
              {session.started && session.phase !== "resolved" ? (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  {/* Left: Clues gathered */}
                  <div className="rounded-xl border border-border bg-surface-subtle/60 p-4 lg:col-span-4">
                    <p className="m-0 mb-2 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Clues found ({String(session.clueSummaries.length)})
                    </p>
                    {session.clueSummaries.length === 0 ? (
                      <p className="m-0 text-sm text-muted-foreground">
                        Tap the items in the room above to uncover clues.
                      </p>
                    ) : (
                      <ul className="m-0 flex list-none flex-col gap-2 p-0">
                        {session.clueSummaries.map((clue) => (
                          <li
                            key={clue.id}
                            className="flex items-start gap-2 text-xs leading-relaxed text-foreground"
                          >
                            <CheckCircle2
                              className="mt-0.5 size-3.5 shrink-0 text-[#15803d] dark:text-[#4ade80]"
                              aria-hidden="true"
                            />
                            <span>{clue.plain}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Right: Fix it & Test it */}
                  <div className="flex flex-col gap-4 lg:col-span-8">
                    {/* Wrong / Unsafe Feedback Card with Instant Retry */}
                    {session.wrongFixFeedback ? (
                      <div
                        data-fix-feedback={session.wrongFixFeedback.outcome}
                        role="status"
                        aria-live="polite"
                        className={cn(
                          "flex flex-col gap-2 rounded-xl border p-4",
                          session.wrongFixFeedback.outcome === "unsafe"
                            ? "border-primary bg-accent"
                            : "border-amber-600/50 bg-amber-500/10"
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                            {session.wrongFixFeedback.outcome === "unsafe" ? (
                              <ShieldAlert
                                className="size-4 text-primary"
                                aria-hidden="true"
                              />
                            ) : (
                              <AlertTriangle
                                className="size-4 text-amber-800 dark:text-amber-300"
                                aria-hidden="true"
                              />
                            )}
                            <span>{session.wrongFixFeedback.title}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              dispatch({
                                type: "MISSION_ACTION",
                                missionId: scenario.id,
                                action: { type: "CLEAR_WRONG_FEEDBACK" },
                              });
                            }}
                            className="inline-flex min-h-11 items-center rounded-lg border border-border-strong bg-surface-elevated px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            Try another fix
                          </button>
                        </div>
                        <p className="m-0 text-xs leading-relaxed text-foreground">
                          <strong>What happened:</strong>{" "}
                          {session.wrongFixFeedback.whatChanged}
                        </p>
                        <p className="m-0 text-xs leading-relaxed text-muted-foreground">
                          <strong>Why it&apos;s still stuck:</strong>{" "}
                          {session.wrongFixFeedback.whyStillBroken}
                        </p>
                      </div>
                    ) : null}

                    {/* Fix it */}
                    <div className="rounded-xl border border-border bg-surface-subtle/60 p-4">
                      <p className="m-0 mb-2.5 flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <Wrench className="size-3.5" aria-hidden="true" />
                        <span>
                          2 · Fix it{" "}
                          {session.phase === "verifying" ? "(Applied ✓)" : ""}
                        </span>
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        {scenario.repairActions.map((repair) => {
                          const chosen = session.appliedFixId === repair.id;
                          return (
                            <button
                              key={repair.id}
                              type="button"
                              data-fix-id={repair.id}
                              disabled={session.phase === "verifying"}
                              onClick={() => {
                                dispatch({
                                  type: "MISSION_ACTION",
                                  missionId: scenario.id,
                                  action: {
                                    type: "APPLY_REPAIR",
                                    repairId: repair.id,
                                  },
                                });
                              }}
                              className={cn(
                                "inline-flex min-h-11 flex-col items-start justify-center rounded-xl border px-3.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed",
                                chosen
                                  ? "border-[#15803d] bg-[#15803d]/15 text-foreground dark:border-[#4ade80]"
                                  : "border-border-strong bg-surface-elevated text-foreground hover:border-primary disabled:opacity-50"
                              )}
                            >
                              <span className="text-sm font-semibold">
                                {repair.plainLabel}
                              </span>
                              <span className="font-mono text-xs text-muted-foreground">
                                {repair.opsLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Test it — BOTH verification gates required */}
                    <div className="rounded-xl border border-border bg-surface-subtle/60 p-4">
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <p className="m-0 flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          <ShieldCheck className="size-3.5" aria-hidden="true" />
                          <span>
                            3 · Test it (
                            {String(session.passedGateIds.length)} /{" "}
                            {String(scenario.verificationGates.length)} checks)
                          </span>
                        </p>
                        {session.phase !== "verifying" ? (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <Lock className="size-3" aria-hidden="true" />
                            <span>Fix the issue above to unlock checks</span>
                          </span>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap gap-2.5">
                        {scenario.verificationGates.map((gate) => {
                          const passed = session.passedGateIds.includes(gate.id);
                          const isWatchingThisGate =
                            scenario.id === "oom-restart-loop" &&
                            gate.id === "stability-watch" &&
                            stabilityWatch.active;
                          return (
                            <button
                              key={gate.id}
                              type="button"
                              data-gate-id={gate.id}
                              data-gate-passed={passed ? "true" : "false"}
                              disabled={
                                session.phase !== "verifying" ||
                                passed ||
                                isWatchingThisGate
                              }
                              onClick={() => {
                                triggerPassGate(gate.id);
                              }}
                              className={cn(
                                "inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed",
                                passed
                                  ? "border-[#15803d]/50 bg-[#15803d]/15 text-[#166534] dark:border-[#4ade80]/50 dark:text-[#4ade80]"
                                  : session.phase === "verifying"
                                    ? "border-primary bg-primary text-primary-foreground hover:opacity-90"
                                    : "border-border bg-surface-elevated text-muted-foreground opacity-60"
                              )}
                            >
                              {passed ? (
                                <CheckCircle2
                                  className="size-4 shrink-0"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Play
                                  className="size-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              <span>
                                {isWatchingThisGate
                                  ? `Watching (${String(stabilityWatch.step)}/3)...`
                                  : gate.plainLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Resolved Debrief */}
              {session.phase === "resolved" ? (
                <DebriefCard
                  scenario={scenario}
                  session={session}
                  mode="guided"
                  bestScore={bestScores[scenario.id] ?? 0}
                  hasNextMission={hasNextMission}
                  onReplay={handleResetMission}
                  onNextMission={() => {
                    const next =
                      INCIDENT_SCENARIOS[scenarioIdx + 1] ??
                      INCIDENT_SCENARIOS[0];
                    handleMissionSelect(next.id);
                  }}
                  onOpenOpsMode={() => {
                    dispatch({ type: "SET_MODE", mode: "ops" });
                  }}
                />
              ) : null}
            </div>
          ) : (
            /* ==================== OPS TERMINAL MODE ==================== */
            <div className="grid grid-cols-1 divide-y divide-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              {/* LEFT: Deterministic Grafana + Loki + Services Panel */}
              <div className="flex min-w-0 flex-col gap-4 p-5 sm:p-6 lg:col-span-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="tablist"
                    aria-label="Observability views"
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-subtle p-1"
                  >
                    {TELEMETRY_TABS.map(({ id, label, Icon }, index) => {
                      const active = telemetryTab === id;
                      return (
                        <button
                          key={id}
                          ref={(el) => {
                            tabRefs.current[id] = el;
                          }}
                          id={`telemetry-tab-${id}`}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          aria-controls="telemetry-tabpanel"
                          tabIndex={active ? 0 : -1}
                          onClick={() => {
                            setTelemetryTab(id);
                          }}
                          onKeyDown={(event) => {
                            handleTabKeyDown(event, index);
                          }}
                          className={cn(
                            "inline-flex min-h-11 items-center gap-1.5 rounded-md px-2.5 font-mono text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                            active
                              ? "bg-surface-elevated text-foreground shadow-xs ring-1 ring-border-strong"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <Icon
                            className="size-3.5 text-primary"
                            aria-hidden="true"
                          />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <span className="font-mono text-xs text-muted-foreground">
                    {isHealthy ? "Recovering" : "Alert active"}
                  </span>
                </div>

                <p className="m-0 text-sm leading-relaxed text-muted-foreground">
                  {scenario.alertSummary}
                </p>

                <div
                  id="telemetry-tabpanel"
                  role="tabpanel"
                  aria-labelledby={`telemetry-tab-${telemetryTab}`}
                >
                  {telemetryTab === "metrics" ? (
                    <div className="flex flex-col gap-3">
                      {scenario.metrics.map((metric) => {
                        const values = series[metric.id] ?? [0];
                        const latest = values[values.length - 1] ?? 0;
                        const tone = isHealthy ? "ok" : metric.brokenSeverity;
                        return (
                          <div
                            key={metric.id}
                            className={cn(
                              "rounded-xl border p-3 transition-colors",
                              tone === "critical"
                                ? "border-primary/45 bg-accent/40"
                                : "border-border bg-surface-subtle/70"
                            )}
                          >
                            <div className="mb-1.5 flex items-baseline justify-between gap-2 font-mono text-xs">
                              <span className="font-semibold text-foreground">
                                {metric.label}
                              </span>
                              <span
                                className={cn(
                                  "font-semibold tabular-nums",
                                  tone === "critical"
                                    ? "text-accent-foreground"
                                    : tone === "warn"
                                      ? "text-amber-900 dark:text-amber-300"
                                      : "text-[#166534] dark:text-[#4ade80]"
                                )}
                              >
                                {String(latest)}
                                {metric.unit}
                              </span>
                            </div>
                            <Sparkline
                              values={values}
                              max={metric.max}
                              tone={tone}
                              label={`${metric.label}: ${String(latest)}${metric.unit}`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  ) : telemetryTab === "logs" ? (
                    <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface-subtle/70 p-3 font-mono text-xs">
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          Loki stream
                        </span>
                        <span>{isHealthy ? "Healthy" : "Errors firing"}</span>
                      </div>
                      {(isHealthy
                        ? scenario.healthyLogs
                        : scenario.brokenLogs
                      ).map((log, logIdx) => (
                        <div
                          key={`${String(logIdx)}-${log.time}-${log.service}`}
                          className={cn(
                            "rounded-lg border px-2.5 py-2 leading-relaxed",
                            log.level === "error"
                              ? "border-primary/45 bg-accent/40 text-foreground"
                              : log.level === "warn"
                                ? "border-amber-500/40 bg-amber-500/10 text-foreground"
                                : "border-[#15803d]/40 bg-[#15803d]/10 text-foreground dark:border-[#4ade80]/40 dark:bg-[#4ade80]/10"
                          )}
                        >
                          <div className="mb-0.5 flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-foreground">
                              {log.time}
                            </span>
                            <span className="rounded bg-surface-elevated px-1.5 py-0.5 text-muted-foreground">
                              {log.service}
                            </span>
                          </div>
                          <div className="break-words text-muted-foreground">
                            {log.message}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {scenario.services.map((svc) => {
                        const status = isHealthy ? "UP" : svc.brokenStatus;
                        const detail = isHealthy
                          ? svc.healthyDetail
                          : svc.brokenDetail;
                        return (
                          <div
                            key={svc.name}
                            className={cn(
                              "rounded-xl border p-3 font-mono text-xs",
                              status === "DOWN"
                                ? "border-primary/45 bg-accent/40"
                                : status === "DEGRADED"
                                  ? "border-amber-500/40 bg-amber-500/10"
                                  : "border-border bg-surface-subtle/70"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-foreground">
                                {svc.name}
                              </span>
                              <span
                                className={cn(
                                  "rounded px-1.5 py-0.5 font-semibold",
                                  status === "DOWN"
                                    ? "bg-accent text-accent-foreground"
                                    : status === "DEGRADED"
                                      ? "bg-amber-500/15 text-amber-900 dark:text-amber-300"
                                      : "bg-[#15803d]/15 text-[#166534] dark:bg-[#4ade80]/15 dark:text-[#4ade80]"
                                )}
                              >
                                {status}
                              </span>
                            </div>
                            <div className="mt-1 text-muted-foreground">
                              {svc.role}
                            </div>
                            <div className="mt-1.5 text-foreground">
                              {detail}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Evidence collected */}
                <div className="rounded-xl border border-border bg-surface-subtle/60 p-3.5">
                  <p className="m-0 mb-2 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Evidence collected ({String(session.clueSummaries.length)})
                  </p>
                  {session.clueSummaries.length === 0 ? (
                    <p className="m-0 text-xs leading-relaxed text-muted-foreground">
                      Run an inspect command on{" "}
                      <code className="font-mono text-foreground">
                        {scenario.host}
                      </code>{" "}
                      to gather root-cause evidence.
                    </p>
                  ) : (
                    <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                      {session.clueSummaries.map((clue) => (
                        <li
                          key={clue.id}
                          className="flex items-start gap-2 text-xs leading-relaxed text-foreground"
                        >
                          <CheckCircle2
                            className="mt-0.5 size-3.5 shrink-0 text-[#15803d] dark:text-[#4ade80]"
                            aria-hidden="true"
                          />
                          <span>{clue.ops}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* RIGHT: Simulated Shell & Lifecycle Actions */}
              <div className="flex min-w-0 flex-col justify-between gap-5 p-5 sm:p-6 lg:col-span-7">
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="m-0 text-lg font-semibold leading-snug text-foreground sm:text-xl">
                      {scenario.code} · {scenario.title}
                    </h3>

                    <button
                      type="button"
                      onClick={() => {
                        setShowOpsHint((prev) => !prev);
                      }}
                      aria-expanded={showOpsHint}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-surface-subtle px-3 font-mono text-xs font-semibold text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <Lightbulb className="size-3.5" aria-hidden="true" />
                      <span>Triage hint</span>
                    </button>
                  </div>

                  {showOpsHint ? (
                    <p className="m-0 rounded-xl border border-border bg-surface-subtle/80 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                      <strong className="font-semibold text-foreground">
                        Triage hint:
                      </strong>{" "}
                      {scenario.hintStep1}
                    </p>
                  ) : null}

                  {/* Shell output transcript — aria-live polite ONLY for command results */}
                  <div
                    role="log"
                    aria-label={`Command output on ${scenario.host}`}
                    aria-live="polite"
                    className="flex min-h-44 flex-col gap-2.5 rounded-xl border border-border bg-surface-subtle p-3.5 font-mono text-xs leading-relaxed"
                  >
                    {session.terminalEntries.length === 0 ? (
                      <div className="text-muted-foreground">
                        <div>
                          Connected to {scenario.host} (Ubuntu 24.04 · Docker ·{" "}
                          {scenario.hostFiles}).
                        </div>
                        <div className="mt-1">
                          Inspect the host, apply the right remediation, then pass
                          both recovery checks. Type{" "}
                          <code className="text-foreground">help</code> for
                          commands.
                        </div>
                      </div>
                    ) : (
                      session.terminalEntries.map((entry) => (
                        <div key={entry.id} className="flex flex-col gap-1">
                          <div className="font-semibold text-foreground">
                            <span className="text-primary">$</span>{" "}
                            {entry.command}
                          </div>
                          {entry.output.map((line, lineIdx) => (
                            <div
                              key={`${String(entry.id)}-${String(lineIdx)}`}
                              className={cn(
                                "break-words pl-3",
                                entry.tone === "success"
                                  ? "text-[#166534] dark:text-[#4ade80]"
                                  : entry.tone === "error"
                                    ? "text-destructive"
                                    : entry.tone === "warn"
                                      ? "text-amber-900 dark:text-amber-300"
                                      : "text-muted-foreground"
                              )}
                            >
                              {line}
                            </div>
                          ))}
                        </div>
                      ))
                    )}
                  </div>

                  {/* Command input — text-base on mobile prevents iOS zoom */}
                  <form
                    onSubmit={handleTypedCommandSubmit}
                    className="flex flex-col gap-2.5 sm:flex-row"
                  >
                    <label htmlFor="ops-shell-input" className="sr-only">
                      Run an allowlisted command on {scenario.host}
                    </label>
                    <div className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-border-strong bg-surface-subtle px-3 font-mono focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
                      <Terminal
                        className="size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <input
                        ref={inputRef}
                        id="ops-shell-input"
                        type="text"
                        value={inputValue}
                        onChange={(e) => {
                          setInputValue(e.currentTarget.value);
                        }}
                        onKeyDown={handleInputKeyDown}
                        placeholder={`Type command on ${scenario.host} (help, clear, reset)...`}
                        autoComplete="off"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        className="min-h-11 w-full min-w-0 bg-transparent py-2 font-mono text-base text-foreground placeholder:text-muted-foreground/75 focus:outline-none sm:text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={!inputValue.trim()}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Run
                    </button>
                  </form>
                </div>

                {session.phase === "resolved" ? (
                  <DebriefCard
                    scenario={scenario}
                    session={session}
                    mode="ops"
                    bestScore={bestScores[scenario.id] ?? 0}
                    hasNextMission={hasNextMission}
                    onReplay={handleResetMission}
                    onNextMission={() => {
                      const next =
                        INCIDENT_SCENARIOS[scenarioIdx + 1] ??
                        INCIDENT_SCENARIOS[0];
                      handleMissionSelect(next.id);
                    }}
                    onOpenOpsMode={() => {
                      dispatch({ type: "SET_MODE", mode: "ops" });
                    }}
                  />
                ) : (
                  <div className="flex flex-col gap-3.5 border-t border-border pt-4">
                    <div>
                      <p className="m-0 mb-2 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        1 · Inspect
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {scenario.inspectActions.map((cmd) => (
                          <button
                            key={cmd.id}
                            type="button"
                            onClick={() => {
                              dispatch({
                                type: "MISSION_ACTION",
                                missionId: scenario.id,
                                action: { type: "RUN_INSPECT", actionId: cmd.id },
                              });
                            }}
                            className="inline-flex min-h-11 max-w-full items-center break-words rounded-lg border border-border bg-surface-subtle px-3 py-1.5 text-left font-mono text-xs text-foreground transition-colors hover:border-primary hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            {cmd.opsLabel}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="m-0 mb-2 flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <Wrench className="size-3" aria-hidden="true" />
                        <span>2 · Remediate</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {scenario.repairActions.map((cmd) => (
                          <button
                            key={cmd.id}
                            type="button"
                            disabled={session.phase === "verifying"}
                            onClick={() => {
                              dispatch({
                                type: "MISSION_ACTION",
                                missionId: scenario.id,
                                action: {
                                  type: "APPLY_REPAIR",
                                  repairId: cmd.id,
                                },
                              });
                            }}
                            className={cn(
                              "inline-flex min-h-11 max-w-full items-center break-words rounded-lg border px-3 py-1.5 text-left font-mono text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50",
                              session.appliedFixId === cmd.id
                                ? "border-[#15803d] bg-[#15803d]/15 text-[#166534] dark:border-[#4ade80] dark:text-[#4ade80]"
                                : "border-border-strong bg-surface-elevated text-foreground hover:border-primary hover:text-primary"
                            )}
                          >
                            {cmd.opsLabel}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="m-0 mb-2 flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <ShieldCheck className="size-3.5" aria-hidden="true" />
                        <span>
                          3 · Verify recovery (
                          {String(session.passedGateIds.length)} /{" "}
                          {String(scenario.verificationGates.length)} required)
                        </span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {scenario.verificationGates.map((gate) => {
                          const passed = session.passedGateIds.includes(gate.id);
                          const isWatchingThisGate =
                            scenario.id === "oom-restart-loop" &&
                            gate.id === "stability-watch" &&
                            stabilityWatch.active;
                          return (
                            <button
                              key={gate.id}
                              type="button"
                              data-ops-gate-id={gate.id}
                              disabled={
                                session.phase !== "verifying" ||
                                passed ||
                                isWatchingThisGate
                              }
                              onClick={() => {
                                triggerPassGate(gate.id);
                              }}
                              className={cn(
                                "inline-flex min-h-11 max-w-full items-center gap-2 break-words rounded-lg border px-3 py-1.5 text-left font-mono text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed",
                                passed
                                  ? "border-[#15803d]/50 bg-[#15803d]/15 text-[#166534] dark:border-[#4ade80]/50 dark:text-[#4ade80]"
                                  : session.phase === "verifying"
                                    ? "border-primary bg-primary text-primary-foreground hover:opacity-90"
                                    : "border-border bg-surface-subtle text-muted-foreground opacity-60"
                              )}
                            >
                              {passed ? (
                                <CheckCircle2
                                  className="size-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                              ) : null}
                              <span>
                                {isWatchingThisGate
                                  ? `Watching (${String(stabilityWatch.step)}/3)...`
                                  : gate.opsLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
