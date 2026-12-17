"use client";

import { useId, useState } from "react";
import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import {
  PRODUCTION_WORK,
  type ProductionWorkItem,
  type WorkspacePaneId,
} from "@/data/portfolio";
import { getIllustrationTransition } from "@/lib/motion-tokens";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

interface TerminalLine {
  readonly id: ProductionWorkItem["id"];
  readonly command: string;
  readonly output: string;
}

const TERMINAL_LINES: readonly TerminalLine[] = [
  {
    id: "pipelines",
    command: "$ gitlab-runner verify",
    output: "runner=docker-tls · trivy ok",
  },
  {
    id: "iac",
    command: "$ terraform plan -out=iam",
    output: "+2 iam_policy · 0 destroy",
  },
  {
    id: "automation",
    command: "$ crontab -l | check-hosts",
    output: "compose: vaultwarden healthy",
  },
] as const;

interface RoutingNode {
  readonly id: string;
  readonly label: string;
  readonly sublabel: string;
  readonly x: number;
  readonly y: number;
}

const ROUTING_NODES: readonly RoutingNode[] = [
  { id: "dns", label: "DNS", sublabel: "internal.zone", x: 302, y: 60 },
  { id: "firewall", label: "Firewall", sublabel: "policy + IPsec", x: 428, y: 60 },
  { id: "nginx", label: "Nginx", sublabel: "TLS :443", x: 302, y: 126 },
  { id: "service", label: "Service", sublabel: ".NET api", x: 428, y: 126 },
] as const;

function PaneActiveBadge({
  x,
  y,
  active,
}: {
  x: number;
  y: number;
  active: boolean;
}) {
  if (!active) {
    return null;
  }

  return (
    <g transform={`translate(${String(x)}, ${String(y)})`}>
      <rect
        x={0}
        y={0}
        width={52}
        height={18}
        rx={9}
        fill="var(--accent)"
        stroke="var(--primary)"
        strokeWidth={1}
      />
      <circle cx={10} cy={9} r={3} fill="var(--primary)" />
      <text
        x={17}
        y={12.5}
        fontSize={9}
        className="fill-accent-foreground font-mono font-semibold"
      >
        FOCUS
      </text>
    </g>
  );
}

export function AboutWorkspace() {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const reducedMotion = usePrefersReducedMotion();
  const transition = getIllustrationTransition(reducedMotion);
  const dotGridId = useId();
  const svgTitleId = useId();
  const cpuFillId = useId();

  const activeItem = PRODUCTION_WORK[activeIndex] ?? PRODUCTION_WORK[0];
  if (!activeItem) {
    return null;
  }

  const activePane: WorkspacePaneId = activeItem.pane;
  const activeNumber = String(activeIndex + 1).padStart(2, "0");

  return (
    <div className="mt-7 grid grid-cols-1 gap-6 min-[900px]:grid-cols-12 min-[900px]:items-start min-[900px]:gap-8">
      <div
        role="group"
        aria-label="Core DevOps responsibilities"
        className="flex min-w-0 flex-col gap-2.5 min-[900px]:col-span-5"
      >
        {PRODUCTION_WORK.map((item, idx) => {
          const isActive = idx === activeIndex;
          const rowNumber = String(idx + 1).padStart(2, "0");

          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                setActiveIndex(idx);
              }}
              className={cn(
                "group flex min-h-12 w-full min-w-0 cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                isActive
                  ? "border-primary bg-accent/65 text-foreground"
                  : "border-border bg-card/75 text-foreground hover:border-border-strong hover:bg-surface-subtle",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 shrink-0 font-mono text-xs font-semibold tabular-nums",
                  isActive ? "text-primary" : "text-muted-foreground",
                )}
              >
                {rowNumber}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold leading-snug text-pretty sm:text-[0.9375rem]">
                  {item.title}
                </span>
                <span
                  className={cn(
                    "mt-0.5 block font-mono text-[0.75rem] leading-snug",
                    isActive ? "text-accent-foreground" : "text-muted-foreground",
                  )}
                >
                  {item.paneLabel}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="min-w-0 min-[900px]:col-span-7">
        <div className="rounded-xl border border-border bg-surface-subtle/85 p-3 sm:p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-0.5">
            <span className="font-mono text-[0.75rem] font-semibold uppercase tracking-wider text-muted-foreground">
              Linux Operations Workspace
            </span>
            <span className="font-mono text-[0.75rem] text-muted-foreground">
              Illustrative example
            </span>
          </div>

          <svg
            viewBox="0 0 560 385"
            role="img"
            aria-labelledby={svgTitleId}
            className="block aspect-[16/11] w-full overflow-hidden rounded-lg border border-border bg-card"
          >
            <title id={svgTitleId}>
              Linux Operations Workspace showing {activeItem.paneLabel} for{" "}
              {activeItem.title}
            </title>

            <defs>
              <pattern
                id={dotGridId}
                width={16}
                height={16}
                patternUnits="userSpaceOnUse"
              >
                <circle
                  cx={1.5}
                  cy={1.5}
                  r={0.9}
                  fill="var(--border-strong)"
                  fillOpacity={0.45}
                />
              </pattern>
              <linearGradient id={cpuFillId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
              </linearGradient>
            </defs>

            <rect width={560} height={385} fill="var(--card)" />
            <rect width={560} height={385} fill={`url(#${dotGridId})`} />

            {/* Pane 1: Terminal / Runner */}
            <motion.g
              initial={false}
              animate={{ opacity: activePane === "terminal" ? 1 : 0.45 }}
              transition={transition}
            >
              <rect
                x={16}
                y={16}
                width={258}
                height={182}
                rx={10}
                fill="var(--surface-elevated)"
                stroke={
                  activePane === "terminal"
                    ? "var(--primary)"
                    : "var(--border-strong)"
                }
                strokeWidth={activePane === "terminal" ? 1.8 : 1}
              />
              <line
                x1={16}
                y1={44}
                x2={274}
                y2={44}
                stroke="var(--border)"
                strokeWidth={1}
              />
              <text
                x={28}
                y={34}
                fontSize={10}
                className="fill-foreground font-mono font-semibold"
              >
                01 · TERMINAL / RUNNER
              </text>
              <PaneActiveBadge x={212} y={21} active={activePane === "terminal"} />

              {TERMINAL_LINES.map((line, lineIdx) => {
                const lineY = 54 + lineIdx * 46;
                const isLineFocused =
                  activePane === "terminal" && activeItem.id === line.id;

                return (
                  <g key={line.id} transform={`translate(26, ${String(lineY)})`}>
                    <rect
                      x={0}
                      y={0}
                      width={238}
                      height={38}
                      rx={6}
                      fill={
                        isLineFocused
                          ? "var(--accent)"
                          : "var(--surface-subtle)"
                      }
                      stroke={
                        isLineFocused ? "var(--primary)" : "var(--border)"
                      }
                      strokeWidth={isLineFocused ? 1.2 : 0.8}
                    />
                    {isLineFocused ? (
                      <rect
                        x={0}
                        y={6}
                        width={3}
                        height={26}
                        rx={1.5}
                        fill="var(--primary)"
                      />
                    ) : null}
                    <text
                      x={10}
                      y={15}
                      fontSize={10.5}
                      className={cn(
                        "font-mono font-semibold",
                        isLineFocused
                          ? "fill-accent-foreground"
                          : "fill-foreground",
                      )}
                    >
                      {line.command}
                    </text>
                    <text
                      x={10}
                      y={30}
                      fontSize={9.5}
                      className="fill-muted-foreground font-mono"
                    >
                      {line.output}
                    </text>
                  </g>
                );
              })}
            </motion.g>

            {/* Pane 2: Routing Sketch */}
            <motion.g
              initial={false}
              animate={{ opacity: activePane === "routing" ? 1 : 0.45 }}
              transition={transition}
            >
              <rect
                x={286}
                y={16}
                width={258}
                height={182}
                rx={10}
                fill="var(--surface-elevated)"
                stroke={
                  activePane === "routing"
                    ? "var(--primary)"
                    : "var(--border-strong)"
                }
                strokeWidth={activePane === "routing" ? 1.8 : 1}
              />
              <line
                x1={286}
                y1={44}
                x2={544}
                y2={44}
                stroke="var(--border)"
                strokeWidth={1}
              />
              <text
                x={298}
                y={34}
                fontSize={10}
                className="fill-foreground font-mono font-semibold"
              >
                02 · ROUTING SKETCH
              </text>
              <PaneActiveBadge x={482} y={21} active={activePane === "routing"} />

              {/* Hop connectors: DNS -> Firewall -> Nginx -> Service */}
              <path
                d="M 398 81 L 424 81"
                fill="none"
                stroke={
                  activePane === "routing"
                    ? "var(--primary)"
                    : "var(--muted-foreground)"
                }
                strokeWidth={1.6}
              />
              <polygon
                points="428,81 421,77 421,85"
                fill={
                  activePane === "routing"
                    ? "var(--primary)"
                    : "var(--muted-foreground)"
                }
              />

              <path
                d="M 476 102 L 476 114 L 350 114 L 350 122"
                fill="none"
                stroke={
                  activePane === "routing"
                    ? "var(--primary)"
                    : "var(--muted-foreground)"
                }
                strokeWidth={1.6}
              />
              <polygon
                points="350,126 346,119 354,119"
                fill={
                  activePane === "routing"
                    ? "var(--primary)"
                    : "var(--muted-foreground)"
                }
              />

              <path
                d="M 398 147 L 424 147"
                fill="none"
                stroke={
                  activePane === "routing"
                    ? "var(--primary)"
                    : "var(--muted-foreground)"
                }
                strokeWidth={1.6}
              />
              <polygon
                points="428,147 421,143 421,151"
                fill={
                  activePane === "routing"
                    ? "var(--primary)"
                    : "var(--muted-foreground)"
                }
              />

              {ROUTING_NODES.map((node) => (
                <g
                  key={node.id}
                  transform={`translate(${String(node.x)}, ${String(node.y)})`}
                >
                  <rect
                    width={96}
                    height={42}
                    rx={8}
                    fill={
                      activePane === "routing"
                        ? "var(--accent)"
                        : "var(--surface-subtle)"
                    }
                    stroke={
                      activePane === "routing"
                        ? "var(--primary)"
                        : "var(--border-strong)"
                    }
                    strokeWidth={activePane === "routing" ? 1.25 : 1}
                  />
                  <text
                    x={10}
                    y={18}
                    fontSize={11}
                    className="fill-foreground font-semibold"
                  >
                    {node.label}
                  </text>
                  <text
                    x={10}
                    y={33}
                    fontSize={9.5}
                    className="fill-muted-foreground font-mono"
                  >
                    {node.sublabel}
                  </text>
                </g>
              ))}

              <text
                x={298}
                y={185}
                fontSize={9.5}
                className="fill-muted-foreground font-mono"
              >
                DNS → Firewall → Nginx → Service
              </text>
            </motion.g>

            {/* Pane 3: Timeline (Synchronized Loki log bar + Prometheus CPU curve) */}
            <motion.g
              initial={false}
              animate={{ opacity: activePane === "timeline" ? 1 : 0.45 }}
              transition={transition}
            >
              <rect
                x={16}
                y={212}
                width={528}
                height={157}
                rx={10}
                fill="var(--surface-elevated)"
                stroke={
                  activePane === "timeline"
                    ? "var(--primary)"
                    : "var(--border-strong)"
                }
                strokeWidth={activePane === "timeline" ? 1.8 : 1}
              />
              <line
                x1={16}
                y1={240}
                x2={544}
                y2={240}
                stroke="var(--border)"
                strokeWidth={1}
              />
              <text
                x={28}
                y={230}
                fontSize={10}
                className="fill-foreground font-mono font-semibold"
              >
                03 · TIMELINE · LOKI LOGS &amp; PROMETHEUS CPU
              </text>
              <PaneActiveBadge x={482} y={217} active={activePane === "timeline"} />

              {/* Vertical correlation cursor at 09:41 */}
              <line
                x1={320}
                y1={248}
                x2={320}
                y2={346}
                stroke="var(--primary)"
                strokeWidth={1.25}
                strokeDasharray="3 3"
              />

              {/* Loki log bar */}
              <text
                x={28}
                y={267}
                fontSize={10}
                className="fill-muted-foreground font-mono font-semibold"
              >
                Loki
              </text>
              <rect
                x={86}
                y={252}
                width={438}
                height={24}
                rx={5}
                fill="var(--surface-subtle)"
                stroke="var(--border)"
                strokeWidth={1}
              />
              {/* Normal log ticks */}
              <line x1={108} y1={257} x2={108} y2={271} stroke="var(--border-strong)" strokeWidth={2} />
              <line x1={146} y1={257} x2={146} y2={271} stroke="var(--border-strong)" strokeWidth={2} />
              <line x1={194} y1={257} x2={194} y2={271} stroke="var(--border-strong)" strokeWidth={2} />
              <line x1={248} y1={257} x2={248} y2={271} stroke="var(--border-strong)" strokeWidth={2} />
              <line x1={402} y1={257} x2={402} y2={271} stroke="var(--border-strong)" strokeWidth={2} />
              <line x1={468} y1={257} x2={468} y2={271} stroke="var(--border-strong)" strokeWidth={2} />

              {/* Synchronized error burst at 09:41 */}
              <rect
                x={306}
                y={255}
                width={28}
                height={18}
                rx={4}
                fill="var(--primary)"
              />
              <text
                x={340}
                y={267}
                fontSize={9.5}
                className="fill-accent-foreground font-mono font-semibold"
              >
                502 upstream timeout
              </text>

              {/* Prometheus CPU curve */}
              <text
                x={28}
                y={316}
                fontSize={10}
                className="fill-muted-foreground font-mono font-semibold"
              >
                CPU %
              </text>
              <rect
                x={86}
                y={286}
                width={438}
                height={54}
                rx={6}
                fill="var(--surface-subtle)"
                stroke="var(--border)"
                strokeWidth={1}
              />
              <line
                x1={86}
                y1={313}
                x2={524}
                y2={313}
                stroke="var(--border)"
                strokeDasharray="2 3"
              />
              <path
                d="M 88 334 L 146 332 L 214 330 L 266 325 L 298 310 L 320 293 L 344 306 L 392 325 L 456 330 L 522 332 L 522 338 L 88 338 Z"
                fill={`url(#${cpuFillId})`}
              />
              <path
                d="M 88 334 L 146 332 L 214 330 L 266 325 L 298 310 L 320 293 L 344 306 L 392 325 L 456 330 L 522 332"
                fill="none"
                stroke="var(--primary)"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={320}
                cy={293}
                r={4}
                fill="var(--primary)"
                stroke="var(--card)"
                strokeWidth={1.5}
              />

              {/* Synchronized timestamps */}
              <text
                x={86}
                y={357}
                fontSize={9.5}
                className="fill-muted-foreground font-mono"
              >
                09:40
              </text>
              <text
                x={320}
                y={357}
                textAnchor="middle"
                fontSize={9.5}
                className="fill-accent-foreground font-mono font-semibold"
              >
                09:41
              </text>
              <text
                x={524}
                y={357}
                textAnchor="end"
                fontSize={9.5}
                className="fill-muted-foreground font-mono"
              >
                09:42
              </text>
            </motion.g>
          </svg>
        </div>

        <div
          role="status"
          className="mt-3 min-h-[92px] rounded-lg border border-border bg-card/85 px-4 py-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="m-0 font-mono text-xs font-semibold uppercase tracking-wider text-accent-foreground">
              {activeNumber} · {activeItem.paneLabel}
            </p>
            <code className="font-mono text-xs text-foreground">
              {activeItem.focusCommand}
            </code>
          </div>
          <p className="prose-measure mt-1.5 mb-0 text-sm leading-relaxed text-pretty text-muted-foreground">
            {activeItem.action}
          </p>
        </div>

        <div className="mt-2.5 flex justify-end">
          <a
            href="#toolkit"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Explore my toolkit
            <ArrowRight className="size-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
