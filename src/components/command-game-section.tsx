"use client";

import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Lightbulb,
  Play,
  RotateCcw,
  Server,
  Terminal,
  Wrench,
} from "lucide-react";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import {
  INCIDENT_SCENARIOS,
  matchShellCommand,
  type IncidentScenario,
  type LiveMetricSpec,
  type ShellCommandAction,
} from "@/data/command-game";
import { cn } from "@/lib/utils";

interface TerminalEntry {
  readonly id: number;
  readonly command: string;
  readonly output: readonly string[];
  readonly tone: "neutral" | "success" | "error";
}

interface ScenarioSession {
  readonly resolved: boolean;
  readonly elapsedSec: number;
  readonly clues: string[];
  readonly logEntries: TerminalEntry[];
  readonly series: Record<string, number[]>;
  readonly showHint: boolean;
}

const HISTORY_LEN = 18;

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

function sampleMetric(
  spec: LiveMetricSpec,
  resolved: boolean,
  tick: number,
  seed: number
): number {
  const [min, max] = resolved ? spec.healthyRange : spec.brokenRange;
  if (min === max) return min;
  const span = max - min;

  if (!resolved && spec.pattern === "sawtooth") {
    const cycle = (tick + seed) % 6;
    return Math.round(min + (cycle / 5) * span);
  }
  if (!resolved && spec.pattern === "pegged") {
    return Math.round(min + (((tick + seed) % 2) * span));
  }
  const wave = (Math.sin((tick + seed) * 1.15) + 1) / 2;
  return Math.round(min + wave * span);
}

function buildInitialSeries(
  scenario: IncidentScenario,
  resolved: boolean
): Record<string, number[]> {
  const map: Record<string, number[]> = {};
  scenario.metrics.forEach((metric, mIdx) => {
    const pts: number[] = [];
    for (let i = 0; i < HISTORY_LEN; i += 1) {
      pts.push(sampleMetric(metric, resolved, i, mIdx * 3));
    }
    map[metric.id] = pts;
  });
  return map;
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
        ? "stroke-amber-600 dark:stroke-amber-400"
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

export function CommandGameSection() {
  const reducedMotion = usePrefersReducedMotion();
  const isPageVisible = useSyncExternalStore(
    subscribeVisibility,
    getVisibilitySnapshot,
    getVisibilityServerSnapshot
  );

  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [telemetryTab, setTelemetryTab] = useState<TelemetryTab>("metrics");
  const [shiftActive, setShiftActive] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const [resolved, setResolved] = useState(false);
  const [sloBudget, setSloBudget] = useState(100);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [solvedTimes, setSolvedTimes] = useState<Record<string, number>>({});
  const [shiftFinished, setShiftFinished] = useState(false);

  const [clues, setClues] = useState<string[]>([]);
  const [logEntries, setLogEntries] = useState<TerminalEntry[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [showHint, setShowHint] = useState(false);

  const scenario = INCIDENT_SCENARIOS[scenarioIdx] ?? INCIDENT_SCENARIOS[0];
  const solvedCount = Object.keys(solvedTimes).length;
  const totalTimeSec = Object.values(solvedTimes).reduce((sum, sec) => sum + sec, 0);

  const [series, setSeries] = useState<Record<string, number[]>>(() =>
    buildInitialSeries(scenario, false)
  );

  const sectionRef = useRef<HTMLElement | null>(null);
  const tickRef = useRef(HISTORY_LEN);
  const sessionsRef = useRef<Map<string, ScenarioSession>>(new Map());
  const commandHistoryRef = useRef<string[]>([]);
  const historyCursorRef = useRef(-1);
  const entryCounterRef = useRef(1);
  const scenarioStartSloRef = useRef(100);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const logBoxRef = useRef<HTMLDivElement | null>(null);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const restartBtnRef = useRef<HTMLButtonElement | null>(null);
  const tabRefs = useRef<Record<TelemetryTab, HTMLButtonElement | null>>({
    metrics: null,
    logs: null,
    services: null,
  });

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

  // Pause live ticker cleanly when #play is offscreen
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

  // Live Grafana metric ticker + SLO drain while shift is active and visible
  useEffect(() => {
    if (!shiftActive || shiftFinished || !isInView || !isPageVisible) return;

    const intervalMs = reducedMotion ? 2200 : 1100;
    const id = window.setInterval(() => {
      const nextTick = tickRef.current + 1;
      tickRef.current = nextTick;
      setSeries((prev) => {
        const next: Record<string, number[]> = {};
        scenario.metrics.forEach((metric, mIdx) => {
          const arr = prev[metric.id] ?? [];
          const nextVal = sampleMetric(metric, resolved, nextTick, mIdx * 3);
          next[metric.id] = [...arr.slice(-(HISTORY_LEN - 1)), nextVal];
        });
        return next;
      });

      if (!resolved) {
        setElapsedSec((prev) => prev + 1);
        setSloBudget((prev) => Math.max(0, prev - 1));
      }
    }, intervalMs);

    return () => {
      window.clearInterval(id);
    };
  }, [shiftActive, shiftFinished, isInView, isPageVisible, resolved, scenario, reducedMotion]);

  // Auto-scroll shell output synchronously before paint to avoid 1-frame jump
  useLayoutEffect(() => {
    const el = logBoxRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [logEntries]);

  const saveCurrentSession = () => {
    sessionsRef.current.set(scenario.id, {
      resolved,
      elapsedSec,
      clues,
      logEntries,
      series,
      showHint,
    });
  };

  const loadScenario = (index: number, keepShiftActive: boolean) => {
    const nextScenario = INCIDENT_SCENARIOS[index] ?? INCIDENT_SCENARIOS[0];
    const saved = sessionsRef.current.get(nextScenario.id);

    setScenarioIdx(index);
    setInputValue("");
    historyCursorRef.current = -1;
    tickRef.current = HISTORY_LEN;
    setShiftActive(keepShiftActive);
    setShiftFinished(false);

    if (saved) {
      setResolved(saved.resolved);
      setElapsedSec(saved.elapsedSec);
      setClues(saved.clues);
      setLogEntries(saved.logEntries);
      setShowHint(saved.showHint);
      setSeries(saved.series);
      return;
    }

    setResolved(false);
    setElapsedSec(0);
    setClues([]);
    setLogEntries([]);
    setShowHint(false);
    setSeries(buildInitialSeries(nextScenario, false));
  };

  const resetCurrentIncident = () => {
    sessionsRef.current.delete(scenario.id);
    setSolvedTimes((prev) => {
      if (!(scenario.id in prev)) return prev;
      return Object.fromEntries(
        Object.entries(prev).filter(([id]) => id !== scenario.id)
      );
    });
    setResolved(false);
    setElapsedSec(0);
    setSloBudget(scenarioStartSloRef.current);
    setClues([]);
    setInputValue("");
    historyCursorRef.current = -1;
    setShowHint(false);
    tickRef.current = HISTORY_LEN;
    setSeries(buildInitialSeries(scenario, false));
    const id = entryCounterRef.current;
    entryCounterRef.current += 1;
    setLogEntries([
      {
        id,
        command: "reset",
        output: [
          `Incident ${scenario.code} reset on ${scenario.host}.`,
          "Metrics, clues, and terminal state restored to initial alert.",
        ],
        tone: "neutral",
      },
    ]);
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const startFreshShift = () => {
    sessionsRef.current.clear();
    commandHistoryRef.current = [];
    historyCursorRef.current = -1;
    scenarioStartSloRef.current = 100;
    setSloBudget(100);
    setSolvedTimes({});
    loadScenario(0, true);
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const appendEntry = (
    command: string,
    output: readonly string[],
    tone: TerminalEntry["tone"]
  ) => {
    const id = entryCounterRef.current;
    entryCounterRef.current += 1;
    setLogEntries((prev) => [...prev.slice(-7), { id, command, output, tone }]);
  };

  const runCommand = (rawCommand: string, directAction?: ShellCommandAction) => {
    const trimmed = rawCommand.trim();
    if (!trimmed || shiftFinished) return;

    if (!directAction) {
      const history = commandHistoryRef.current;
      if (history[history.length - 1] !== trimmed) {
        history.push(trimmed);
        if (history.length > 30) {
          history.shift();
        }
      }
      historyCursorRef.current = -1;
    }

    const normalized = trimmed.toLowerCase();
    if (!directAction && normalized === "reset") {
      resetCurrentIncident();
      return;
    }
    if (!directAction && normalized === "clear") {
      setInputValue("");
      setLogEntries([]);
      return;
    }
    if (!directAction && normalized === "help") {
      setInputValue("");
      const inspectList = scenario.commands
        .filter((c) => c.kind === "inspect")
        .map((c) => c.command)
        .join(" | ");
      appendEntry(
        trimmed,
        [
          `Inspect commands: ${inspectList}`,
          "Shell built-ins: help | clear | reset",
          "Apply the right fix command below once you identify the root cause.",
        ],
        "neutral"
      );
      return;
    }

    if (resolved) return;

    if (!shiftActive) {
      setShiftActive(true);
    }

    const matched = directAction ?? matchShellCommand(trimmed, scenario);
    setInputValue("");

    if (!matched) {
      appendEntry(
        trimmed,
        [
          `bash: "${trimmed}" did not match an expected diagnostic or fix on ${scenario.host}.`,
          "Tip: Try an Inspect or Remediate command below, or type help.",
        ],
        "error"
      );
      return;
    }

    if (matched.kind === "inspect") {
      appendEntry(trimmed, matched.output, "neutral");
      const clueText = matched.clue;
      if (clueText && !clues.includes(clueText)) {
        setClues((prev) => [...prev, clueText]);
      }
      return;
    }

    if (matched.isSolution) {
      const durationSec = Math.max(1, elapsedSec);
      appendEntry(trimmed, matched.output, "success");
      setResolved(true);
      setSolvedTimes((prev) =>
        scenario.id in prev ? prev : { ...prev, [scenario.id]: durationSec }
      );
      // Immediately push healthy values into Grafana charts so recovery is felt right away
      const nextTick = tickRef.current + 1;
      tickRef.current = nextTick;
      setSeries((prev) => {
        const next: Record<string, number[]> = {};
        scenario.metrics.forEach((metric, mIdx) => {
          const arr = prev[metric.id] ?? [];
          const healthyVal = sampleMetric(metric, true, nextTick, mIdx * 3);
          next[metric.id] = [...arr.slice(-(HISTORY_LEN - 1)), healthyVal];
        });
        return next;
      });
      window.requestAnimationFrame(() => {
        nextBtnRef.current?.focus();
      });
      return;
    }

    // Wrong remediation
    setSloBudget((prev) => Math.max(0, prev - 10));
    appendEntry(
      trimmed,
      [
        ...matched.output,
        matched.wrongFixReason ?? "Metrics are still firing (-10% SLO budget).",
      ],
      "error"
    );
  };

  const handleSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    runCommand(inputValue);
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

  const handleNextIncident = () => {
    saveCurrentSession();
    if (scenarioIdx + 1 >= INCIDENT_SCENARIOS.length) {
      setShiftFinished(true);
      window.requestAnimationFrame(() => {
        restartBtnRef.current?.focus();
      });
      return;
    }
    scenarioStartSloRef.current = sloBudget;
    loadScenario(scenarioIdx + 1, true);
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const inspectCommands = scenario.commands.filter((c) => c.kind === "inspect");
  const fixCommands = scenario.commands.filter((c) => c.kind === "fix");

  return (
    <section
      ref={sectionRef}
      id="play"
      aria-labelledby="play-heading"
      tabIndex={-1}
      className="scroll-mt-24 outline-none"
    >
      <div className="content-width">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <p className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider text-accent-foreground">
              Playable incident sim
            </p>
            <h2
              id="play-heading"
              className="m-0 text-[clamp(2.25rem,4vw,3.75rem)] font-[680] leading-[1.08] tracking-[-0.055em] text-balance text-foreground"
            >
              Debug a live <em>outage.</em>
            </h2>
            <p className="mt-4 mb-0 text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
              Read the live Grafana metrics, run Linux or Docker commands to find
              the root cause, and recover the service before the SLO budget runs
              dry.
            </p>
          </div>

          {/* Scenario selector pills */}
          <div
            role="group"
            aria-label="Choose production incident"
            className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-border bg-surface-subtle p-1"
          >
            {INCIDENT_SCENARIOS.map((item, idx) => {
              const active = !shiftFinished && idx === scenarioIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (!shiftFinished && idx === scenarioIdx) return;
                    if (!shiftFinished) {
                      saveCurrentSession();
                    }
                    scenarioStartSloRef.current = sloBudget;
                    loadScenario(idx, shiftActive);
                  }}
                  aria-pressed={active}
                  className={cn(
                    "min-h-10 rounded-full px-3.5 font-mono text-xs font-semibold transition-colors",
                    active
                      ? "bg-surface-elevated text-foreground shadow-xs ring-1 ring-border-strong"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {item.code}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10 overflow-hidden rounded-2xl border border-border bg-surface-elevated/80 shadow-sm">
          {/* Top HUD: Incident status, SLO budget bar, MTTR */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-subtle/75 px-4 py-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-semibold",
                  resolved || shiftFinished
                    ? "border-[#15803d]/40 bg-[#15803d]/10 text-[#166534] dark:border-[#4ade80]/40 dark:bg-[#4ade80]/10 dark:text-[#4ade80]"
                    : "border-primary/45 bg-accent text-accent-foreground"
                )}
              >
                {resolved || shiftFinished ? (
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="size-3.5" aria-hidden="true" />
                )}
                {shiftFinished
                  ? "SHIFT COMPLETE"
                  : resolved
                    ? "HEALTHY"
                    : "ALERT FIRING"}
              </span>
              <span className="font-semibold text-foreground">
                {scenario.code} · {scenario.host}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">SLO Budget</span>
                <div
                  className="h-2 w-20 overflow-hidden rounded-full bg-border"
                  aria-hidden="true"
                >
                  <div
                    className={cn(
                      "h-full w-full origin-left transition-transform duration-300 ease-out",
                      sloBudget > 50
                        ? "bg-[#15803d] dark:bg-[#4ade80]"
                        : sloBudget > 25
                          ? "bg-amber-500"
                          : "bg-primary"
                    )}
                    style={{
                      transform: `translate3d(0, 0, 0) scaleX(${String(sloBudget / 100)})`,
                      willChange: "transform",
                    }}
                  />
                </div>
                <strong className="tabular-nums text-foreground">
                  {String(sloBudget)}%
                </strong>
              </div>
              <span className="text-muted-foreground">
                Solved{" "}
                <strong className="tabular-nums text-foreground">
                  {String(solvedCount)}/{String(INCIDENT_SCENARIOS.length)}
                </strong>
              </span>
            </div>
          </div>

          {shiftFinished ? (
            <div className="flex flex-col items-start gap-6 p-6 sm:p-10">
              <div className="flex flex-col gap-2">
                <p className="m-0 font-mono text-xs font-semibold uppercase tracking-wider text-accent-foreground">
                  On-call shift summary
                </p>
                <h3 className="m-0 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                  {solvedCount === INCIDENT_SCENARIOS.length
                    ? `All ${String(INCIDENT_SCENARIOS.length)} incidents mitigated.`
                    : `${String(solvedCount)} of ${String(INCIDENT_SCENARIOS.length)} incidents mitigated.`}
                </h3>
                <p className="m-0 max-w-[58ch] text-base leading-relaxed text-muted-foreground">
                  Remaining SLO budget: <strong>{String(sloBudget)}%</strong> ·
                  Average resolution time:{" "}
                  <strong>
                    {String(
                      solvedCount > 0
                        ? Math.max(1, Math.round(totalTimeSec / solvedCount))
                        : 0
                    )}
                    s
                  </strong>
                  .{" "}
                  {solvedCount === INCIDENT_SCENARIOS.length
                    ? "Every dashboard is back to green."
                    : "Select an open incident above to finish or start a new shift."}
                </p>
              </div>
              <button
                ref={restartBtnRef}
                type="button"
                onClick={startFreshShift}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                <span>Start new shift</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 divide-y divide-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              {/* LEFT: Live Grafana + Loki + Services Panel (5 cols) */}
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
                            "inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 font-mono text-xs font-semibold transition-colors",
                            active
                              ? "bg-surface-elevated text-foreground shadow-xs ring-1 ring-border-strong"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <Icon className="size-3.5 text-primary" aria-hidden="true" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {!shiftActive ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShiftActive(true);
                        inputRef.current?.focus();
                      }}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-primary px-3 font-mono text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                    >
                      <Play className="size-3" aria-hidden="true" />
                      <span>Start live</span>
                    </button>
                  ) : (
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      T+{String(elapsedSec)}s
                    </span>
                  )}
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
                        const tone = resolved ? "ok" : metric.brokenSeverity;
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
                                    ? "text-primary"
                                    : tone === "warn"
                                      ? "text-amber-700 dark:text-amber-400"
                                      : "text-[#15803d] dark:text-[#4ade80]"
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
                              label={`${metric.label}: currently ${String(latest)}${metric.unit}`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  ) : telemetryTab === "logs" ? (
                    <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface-subtle/70 p-3 font-mono text-xs">
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span className="font-semibold text-foreground">Loki live stream</span>
                        <span>{resolved ? "Healthy" : "Errors firing"}</span>
                      </div>
                      {(resolved ? scenario.healthyLogs : scenario.brokenLogs).map((log, logIdx) => (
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
                            <span className="font-semibold text-foreground">{log.time}</span>
                            <span className="rounded bg-surface-elevated px-1.5 py-0.5 text-muted-foreground">
                              {log.service}
                            </span>
                          </div>
                          <div className="break-words text-muted-foreground">{log.message}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {scenario.services.map((svc) => {
                        const status = resolved ? "UP" : svc.brokenStatus;
                        const detail = resolved ? svc.healthyDetail : svc.brokenDetail;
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
                              <span className="font-semibold text-foreground">{svc.name}</span>
                              <span
                                className={cn(
                                  "rounded px-1.5 py-0.5 font-semibold",
                                  status === "DOWN"
                                    ? "bg-accent text-accent-foreground"
                                    : status === "DEGRADED"
                                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                                      : "bg-[#15803d]/15 text-[#166534] dark:bg-[#4ade80]/15 dark:text-[#4ade80]"
                                )}
                              >
                                {status}
                              </span>
                            </div>
                            <div className="mt-1 text-muted-foreground">{svc.role}</div>
                            <div className="mt-1.5 text-foreground">{detail}</div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Discovered clues notebook */}
                <div className="rounded-xl border border-border bg-surface-subtle/60 p-3.5">
                  <p className="m-0 mb-2 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Evidence collected ({String(clues.length)}/{String(inspectCommands.length)})
                  </p>
                  {clues.length === 0 ? (
                    <p className="m-0 text-xs leading-relaxed text-muted-foreground">
                      Run an Inspect command on the right to gather clues from{" "}
                      <code className="font-mono text-foreground">{scenario.host}</code>.
                    </p>
                  ) : (
                    <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                      {clues.map((clue) => (
                        <li
                          key={clue}
                          className="flex items-start gap-2 text-xs leading-relaxed text-foreground"
                        >
                          <CheckCircle2
                            className="mt-0.5 size-3.5 shrink-0 text-[#15803d] dark:text-[#4ade80]"
                            aria-hidden="true"
                          />
                          <span>{clue}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* RIGHT: Interactive Ops Shell (7 cols) */}
              <div className="flex min-w-0 flex-col justify-between gap-5 p-5 sm:p-6 lg:col-span-7">
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="m-0 text-lg font-semibold leading-snug text-foreground sm:text-xl">
                      {scenario.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowHint((prev) => !prev);
                        }}
                        aria-expanded={showHint}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-surface-subtle px-3 font-mono text-xs font-semibold text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-elevated"
                      >
                        <Lightbulb className="size-3.5" aria-hidden="true" />
                        <span>Metric hint</span>
                      </button>
                      <button
                        type="button"
                        onClick={resetCurrentIncident}
                        aria-label={`Reset incident ${scenario.code}`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-surface-subtle px-3 font-mono text-xs font-semibold text-foreground transition-colors hover:border-primary hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-elevated"
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>

                  {showHint ? (
                    <p className="m-0 rounded-xl border border-border bg-surface-subtle/80 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                      <strong className="font-semibold text-foreground">
                        Reading the graph:
                      </strong>{" "}
                      {scenario.metricHint}
                    </p>
                  ) : null}

                  {/* Shell output transcript */}
                  <div
                    ref={logBoxRef}
                    role="log"
                    aria-label={`Command output on ${scenario.host}`}
                    aria-live="polite"
                    className="flex h-48 flex-col gap-2.5 overflow-y-auto rounded-xl border border-border bg-surface-subtle p-3.5 font-mono text-xs leading-relaxed"
                  >
                    {logEntries.length === 0 ? (
                      <div className="text-muted-foreground">
                        <div>Connected to {scenario.host} (Ubuntu 24.04 · Docker).</div>
                        <div className="mt-1">
                          Judge the Grafana graphs on the left, inspect the host,
                          then apply the right fix.
                        </div>
                      </div>
                    ) : (
                      logEntries.map((entry) => (
                        <div key={entry.id} className="flex flex-col gap-1">
                          <div className="font-semibold text-foreground">
                            <span className="text-primary">$</span> {entry.command}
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

                  {/* Command input */}
                  <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
                    <label htmlFor="ops-shell-input" className="sr-only">
                      Run a Linux or Docker command on {scenario.host}
                    </label>
                    <div className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-border-strong bg-surface-subtle px-3 font-mono text-xs focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 sm:text-sm">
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
                        disabled={resolved}
                        placeholder={`Type a command on ${scenario.host} (or click below)...`}
                        autoComplete="off"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        className="w-full min-w-0 bg-transparent py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground/75 focus:outline-none disabled:opacity-60 sm:text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={resolved || !inputValue.trim()}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                    >
                      Run
                    </button>
                  </form>
                </div>

                {/* Quick command dock OR Resolution banner */}
                {resolved ? (
                  <div className="flex flex-col gap-3 rounded-xl border border-[#15803d]/40 bg-[#15803d]/10 p-4 dark:border-[#4ade80]/40 dark:bg-[#4ade80]/10">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <CheckCircle2
                          className="size-4 shrink-0 text-[#15803d] dark:text-[#4ade80]"
                          aria-hidden="true"
                        />
                        <span>Incident resolved in {String(Math.max(1, elapsedSec))}s</span>
                      </div>
                      <button
                        ref={nextBtnRef}
                        type="button"
                        onClick={handleNextIncident}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                      >
                        <span>
                          {scenarioIdx + 1 >= INCIDENT_SCENARIOS.length
                            ? "Finish shift"
                            : "Next incident"}
                        </span>
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="m-0 text-sm leading-relaxed text-foreground">
                      {scenario.resolutionSummary}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3.5 border-t border-border pt-4">
                    <div>
                      <p className="m-0 mb-2 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        1 · Inspect host
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {inspectCommands.map((cmd) => (
                          <button
                            key={cmd.id}
                            type="button"
                            onClick={() => {
                              runCommand(cmd.command, cmd);
                            }}
                            className="inline-flex min-h-9 max-w-full items-center break-words rounded-lg border border-border bg-surface-subtle px-3 py-1.5 text-left font-mono text-xs text-foreground transition-colors hover:border-primary hover:bg-surface-elevated"
                          >
                            {cmd.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="m-0 mb-2 flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <Wrench className="size-3" aria-hidden="true" />
                        <span>2 · Apply fix (wrong fix costs -10% SLO)</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {fixCommands.map((cmd) => (
                          <button
                            key={cmd.id}
                            type="button"
                            onClick={() => {
                              runCommand(cmd.command, cmd);
                            }}
                            className="inline-flex min-h-9 max-w-full items-center break-words rounded-lg border border-border-strong bg-surface-elevated px-3 py-1.5 text-left font-mono text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
                          >
                            {cmd.label}
                          </button>
                        ))}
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
