"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Flame,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useAvatarHandoff } from "@/lib/avatar-handoff";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

interface ServerBlade {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly healthy: boolean;
  readonly errorCode: string;
}

const INITIAL_BLADES: readonly ServerBlade[] = [
  { id: "edge", name: "nginx-edge", role: "TLS · :443", healthy: true, errorCode: "502!" },
  { id: "api", name: "payment-api", role: ".NET · :8080", healthy: true, errorCode: "OOM!" },
  { id: "worker", name: "queue-worker", role: "Jobs · async", healthy: true, errorCode: "STUCK" },
  { id: "db", name: "postgres-01", role: "Primary DB", healthy: true, errorCode: "LOCK!" },
] as const;

const FRIDAY_DISASTERS = [
  "Deployed at 4:58 PM on Friday. Bold move.",
  "\"It worked on my laptop\" — famous last words.",
  "Someone edited nginx.conf directly in production.",
  "TLS cert expired 2 minutes into the weekend.",
  "DNS change propagated... to the wrong IP.",
  "Container hit 100% RAM. Classic OOMKill.",
  "Unpinned `latest` tag broke the build. Again.",
] as const;

const RECOVERY_LINES = [
  "Crisis averted. Weekend saved.",
  "Shubarna rolled it back in 12 seconds.",
  "200 OK across all nodes. Grab a coffee.",
  "Logs checked, root cause fixed, pager silent.",
] as const;

export function HeroControlDeck() {
  const reducedMotion = usePrefersReducedMotion();
  const handoff = useAvatarHandoff();
  const trafficSvgRef = useRef<SVGSVGElement | null>(null);
  const [blades, setBlades] = useState<readonly ServerBlade[]>(INITIAL_BLADES);
  const [statusMessage, setStatusMessage] = useState<string>(
    "All 4 nodes humming. Dare to deploy on Friday?",
  );
  const [fridayCount, setFridayCount] = useState(0);
  const [fixedCount, setFixedCount] = useState(0);
  const [loadSurge, setLoadSurge] = useState(false);
  const [shakingId, setShakingId] = useState<string | null>(null);

  const downCount = blades.filter((b) => !b.healthy).length;
  const allHealthy = downCount === 0;
  const uptimeText =
    downCount === 0
      ? "99.99%"
      : downCount === 1
        ? "94.20%"
        : downCount === 2
          ? "71.50%"
          : downCount === 3
            ? "38.10%"
            : "0.00% 🔥";

  useEffect(() => {
    const syncTrafficSvg = () => {
      const svg = trafficSvgRef.current;
      if (!svg) return;
      const shouldPause =
        reducedMotion ||
        handoff === "companion" ||
        document.visibilityState === "hidden";
      if (shouldPause) {
        if (typeof svg.pauseAnimations === "function") {
          svg.pauseAnimations();
        }
      } else if (typeof svg.unpauseAnimations === "function") {
        svg.unpauseAnimations();
      }
    };

    syncTrafficSvg();
    document.addEventListener("visibilitychange", syncTrafficSvg);
    return () => {
      document.removeEventListener("visibilitychange", syncTrafficSvg);
    };
  }, [handoff, reducedMotion]);

  useEffect(() => {
    if (!shakingId) return;
    const t = window.setTimeout(() => {
      setShakingId(null);
    }, 360);
    return () => {
      window.clearTimeout(t);
    };
  }, [shakingId]);

  const handleDeployFriday = useCallback(() => {
    const healthyIndices = blades
      .map((b, i) => (b.healthy ? i : -1))
      .filter((i) => i >= 0);

    const nextFriday = fridayCount + 1;
    setFridayCount(nextFriday);

    if (healthyIndices.length === 0) {
      setStatusMessage("Everything is already on fire! Tap a red blade or hit Fix All.");
      setShakingId("all");
      return;
    }

    const pickIdx =
      healthyIndices[nextFriday % healthyIndices.length] ?? healthyIndices[0] ?? 0;
    const targetBlade = blades[pickIdx];

    setBlades((prev) =>
      prev.map((b, idx) => (idx === pickIdx ? { ...b, healthy: false } : b)),
    );
    if (targetBlade) {
      setShakingId(targetBlade.id);
    }
    setStatusMessage(
      FRIDAY_DISASTERS[nextFriday % FRIDAY_DISASTERS.length] ??
        FRIDAY_DISASTERS[0],
    );
  }, [blades, fridayCount]);

  const handleToggleBlade = useCallback(
    (bladeId: string) => {
      const target = blades.find((b) => b.id === bladeId);
      if (!target) return;

      if (!target.healthy) {
        const nextFixed = fixedCount + 1;
        setFixedCount(nextFixed);
        setBlades((prev) =>
          prev.map((b) => (b.id === bladeId ? { ...b, healthy: true } : b)),
        );
        const remainingDown = downCount - 1;
        setStatusMessage(
          remainingDown === 0
            ? (RECOVERY_LINES[nextFixed % RECOVERY_LINES.length] ??
              RECOVERY_LINES[0])
            : `Patched ${target.name} back to 200 OK! (${String(remainingDown)} left)`,
        );
      } else {
        setBlades((prev) =>
          prev.map((b) => (b.id === bladeId ? { ...b, healthy: false } : b)),
        );
        setShakingId(bladeId);
        setStatusMessage(
          `You poked ${target.name} and it threw ${target.errorCode} Tap it again to fix!`,
        );
      }
    },
    [blades, downCount, fixedCount],
  );

  const handleFixAll = useCallback(() => {
    const nextFixed = fixedCount + Math.max(1, downCount);
    setFixedCount(nextFixed);
    setBlades(INITIAL_BLADES);
    setLoadSurge(false);
    setStatusMessage(
      RECOVERY_LINES[nextFixed % RECOVERY_LINES.length] ?? RECOVERY_LINES[0],
    );
  }, [downCount, fixedCount]);

  return (
    <div
      className={cn(
        "relative w-full max-w-[540px] rounded-[26px] border p-4 text-left shadow-[0_20px_48px_-20px_rgba(24,20,16,0.24)] transition-colors duration-200 sm:p-5 dark:shadow-[0_24px_54px_-20px_rgba(0,0,0,0.68)]",
        allHealthy
          ? "border-border-strong/80 bg-card/96 dark:bg-[#191b22]/96"
          : "border-[#c9411b]/70 bg-[#fff8f5]/98 dark:border-[#ec6d49]/70 dark:bg-[#22191a]/98",
      )}
      aria-label="Interactive mini server rack toy"
    >
      {/* Top Fun HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              "size-2.5 rounded-full",
              allHealthy
                ? "bg-[#2d684b] dark:bg-[#5cb886]"
                : "bg-[#c9411b] dark:bg-[#ec6d49]",
              !reducedMotion && "animate-pulse",
            )}
          />
          <span className="font-mono text-xs font-bold tracking-[0.04em] text-foreground">
            MINI PROD RACK
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
          <span className="rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-muted-foreground">
            Fixed: <span className="text-foreground">{fixedCount}</span>
          </span>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 tabular-nums",
              allHealthy
                ? "bg-[#cde1d1] text-[#1c4b34] dark:bg-[#244233] dark:text-[#a8e6c1]"
                : "bg-[#f2d3c5] text-[#7a230b] dark:bg-[#4b2920] dark:text-[#ffc2ae]",
            )}
          >
            {uptimeText}
          </span>
        </div>
      </div>

      {/* Live Animated Packet Traffic Pipe */}
      <div className="mt-3 overflow-hidden rounded-xl border border-border bg-surface-subtle/75 px-3 py-2">
        <div className="flex items-center justify-between font-mono text-[10px] font-semibold text-muted-foreground">
          <span>TRAFFIC {loadSurge ? "(10x SURGE!)" : "(NORMAL)"}</span>
          <span>
            {allHealthy
              ? "200 OK → flowing"
              : `${String(downCount)} node${downCount === 1 ? "" : "s"} panicking`}
          </span>
        </div>
        <svg
          ref={trafficSvgRef}
          aria-hidden="true"
          viewBox="0 0 420 22"
          className="mt-1.5 h-5 w-full"
        >
          <line
            x1="8"
            y1="11"
            x2="412"
            y2="11"
            stroke="var(--border-strong)"
            strokeWidth="2"
            strokeDasharray="4 6"
          />
          {!reducedMotion &&
            [0, 1, 2, 3, 4].map((i) => {
              const dur = loadSurge ? "0.85s" : "2.1s";
              const begin = `${String(i * (loadSurge ? 0.17 : 0.42))}s`;
              const fill = allHealthy
                ? "#3f8d65"
                : i % 2 === 0
                  ? "#c9411b"
                  : "#d97706";
              return (
                <circle key={i} cy="11" r={loadSurge ? 4.5 : 3.5} fill={fill}>
                  <animate
                    attributeName="cx"
                    from="10"
                    to={allHealthy ? "410" : "230"}
                    dur={dur}
                    begin={begin}
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values={allHealthy ? "0;1;1;0" : "0;1;0.9;0"}
                    dur={dur}
                    begin={begin}
                    repeatCount="indefinite"
                  />
                </circle>
              );
            })}
          {reducedMotion && (
            <circle
              cx={allHealthy ? "380" : "210"}
              cy="11"
              r="4"
              fill={allHealthy ? "#3f8d65" : "#c9411b"}
            />
          )}
        </svg>
      </div>

      {/* 4 Tappable Server Blades (Click to break or whack back to healthy!) */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        {blades.map((blade) => {
          const isShaking =
            !reducedMotion && (shakingId === blade.id || shakingId === "all");
          return (
            <button
              key={blade.id}
              type="button"
              onClick={() => {
                handleToggleBlade(blade.id);
              }}
              className={cn(
                "group relative flex cursor-pointer flex-col rounded-2xl border p-3 text-left transition-all duration-150 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                blade.healthy
                  ? "border-border bg-surface-subtle/85 hover:-translate-y-0.5 hover:border-border-strong"
                  : "border-[#c9411b] bg-[#f9ebe5] hover:-translate-y-0.5 dark:border-[#ec6d49] dark:bg-[#33221f]",
                isShaking && "translate-x-1",
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-2.5 rounded-full",
                      blade.healthy
                        ? "bg-[#2d684b] dark:bg-[#5cb886]"
                        : "bg-[#c9411b] dark:bg-[#ec6d49]",
                      !reducedMotion && !blade.healthy && "animate-ping",
                    )}
                  />
                  <span className="font-mono text-xs font-bold text-foreground">
                    {blade.name}
                  </span>
                </div>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold",
                    blade.healthy
                      ? "bg-[#cde1d1] text-[#1c4b34] dark:bg-[#244233] dark:text-[#a8e6c1]"
                      : "bg-[#c9411b] text-white dark:bg-[#ec6d49] dark:text-[#16110e]",
                  )}
                >
                  {blade.healthy ? "OK" : blade.errorCode}
                </span>
              </div>

              <div className="mt-2 flex items-center justify-between">
                <span className="font-mono text-[10px] text-muted-foreground">
                  {blade.role}
                </span>
                <span className="font-mono text-[10px] font-semibold text-foreground/85 group-hover:text-primary">
                  {blade.healthy ? "poke" : "tap to fix"}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Funny Live Pager Message */}
      <div
        role="status"
        aria-live="polite"
        className="mt-3 flex items-center gap-2 rounded-xl border border-border bg-[#201e1b] px-3 py-2.5 font-mono text-xs text-[#f4f2ec] dark:bg-[#111318]"
      >
        <Sparkles className="size-3.5 shrink-0 text-[#f79b7e]" aria-hidden="true" />
        <span className="leading-snug">{statusMessage}</span>
      </div>

      {/* Tempting Fun Action Buttons */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleDeployFriday}
          className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 font-mono text-xs font-bold text-primary-foreground shadow-xs transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ShieldAlert className="size-3.5" aria-hidden="true" />
          <span>Deploy on Friday</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setLoadSurge((prev) => !prev);
            setStatusMessage(
              loadSurge
                ? "Traffic back to normal. Server fans relaxing."
                : "10x traffic spike! Watch the packets fly.",
            );
          }}
          aria-pressed={loadSurge}
          className={cn(
            "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-xs font-semibold transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            loadSurge
              ? "border-primary bg-accent text-accent-foreground"
              : "border-border-strong bg-surface-subtle text-foreground hover:border-primary",
          )}
        >
          <Flame className="size-3.5 text-primary" aria-hidden="true" />
          <span>10x Load</span>
        </button>

        {!allHealthy && (
          <button
            type="button"
            onClick={handleFixAll}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[#2d684b] bg-[#e8f0e9] px-3 py-1.5 font-mono text-xs font-bold text-[#1c4b34] transition-colors hover:bg-[#d7e7da] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:border-[#5cb886] dark:bg-[#1e2d25] dark:text-[#a8e6c1]"
          >
            <Wrench className="size-3.5" aria-hidden="true" />
            <span>Fix all</span>
          </button>
        )}

        {allHealthy && fixedCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setFixedCount(0);
              setFridayCount(0);
              setLoadSurge(false);
              setStatusMessage("Fresh shift started. Dare to deploy on Friday?");
            }}
            aria-label="Reset mini prod rack"
            className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-full border border-border bg-surface-subtle px-3 py-1.5 font-mono text-xs font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
