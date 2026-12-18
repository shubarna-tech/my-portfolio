"use client";

import { useId, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { motion } from "motion/react";
import {
  AWS_ROLE_MAP,
  AWS_ROLE_SPECS,
  NETWORK_HOP_MAP,
  NETWORK_HOP_SPECS,
  RELEASE_LAYER_MAP,
  RELEASE_LAYER_SPECS,
  type AwsRoleId,
  type NetworkHopId,
  type ReleaseLayerId,
} from "@/data/work";
import {
  getIllustrationTransition,
  getPathTransition,
} from "@/lib/motion-tokens";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

interface VisualProps {
  readonly interactive?: boolean;
}

interface DiagramFrameProps {
  readonly title: string;
  readonly statusLabel: string;
  readonly statusTone: "alert" | "healthy" | "neutral";
  readonly svgLabel: string;
  readonly interactive: boolean;
  readonly children: ReactNode;
}

const SVG_VIEWBOX = "0 0 352 220";

function ArrowMarkerDefs({
  terracottaId,
  healthyId,
  mutedId,
}: {
  readonly terracottaId: string;
  readonly healthyId: string;
  readonly mutedId: string;
}) {
  return (
    <defs>
      <marker
        id={terracottaId}
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="5"
        markerHeight="5"
        orient="auto"
      >
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--primary)" />
      </marker>
      <marker
        id={healthyId}
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="5"
        markerHeight="5"
        orient="auto"
      >
        <path
          d="M 0 1 L 10 5 L 0 9 z"
          className="fill-[#166534] dark:fill-[#4ade80]"
        />
      </marker>
      <marker
        id={mutedId}
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="5"
        markerHeight="5"
        orient="auto"
      >
        <path d="M 0 1 L 10 5 L 0 9 z" className="fill-muted-foreground" />
      </marker>
    </defs>
  );
}

function DiagramFrame({
  title,
  statusLabel,
  statusTone,
  svgLabel,
  interactive,
  children,
}: DiagramFrameProps) {
  const dotGridId = useId();

  return (
    <span className="relative block overflow-hidden rounded-xl border border-border bg-surface-subtle p-2.5 sm:p-3.5">
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full text-foreground/[0.06]"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id={dotGridId}
            width="18"
            height="18"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="1.5" cy="1.5" r="1" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${dotGridId})`} />
      </svg>

      <span className="relative z-10 mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
            {title}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-xs font-medium",
              statusTone === "alert" &&
                "border-primary/45 bg-accent text-accent-foreground",
              statusTone === "healthy" &&
                "border-[#166534]/35 bg-[#166534]/10 text-[#166534] dark:border-[#4ade80]/35 dark:bg-[#4ade80]/10 dark:text-[#4ade80]",
              statusTone === "neutral" &&
                "border-border bg-surface-elevated text-muted-foreground"
            )}
          >
            {statusTone === "alert" && (
              <AlertTriangle className="size-3 shrink-0" aria-hidden="true" />
            )}
            {statusTone === "healthy" && (
              <Check className="size-3 shrink-0" aria-hidden="true" />
            )}
            {statusLabel}
          </span>
        </span>

        <span className="inline-flex items-center rounded-md border border-border bg-surface-elevated px-2 py-0.5 font-mono text-xs font-medium text-muted-foreground">
          Illustrative example
        </span>
      </span>

      <span
        className={cn(
          "relative z-10 block w-full overflow-hidden rounded-lg border border-border bg-surface-elevated/85",
          "aspect-[16/10] max-h-[260px] sm:aspect-[16/9]"
        )}
      >
        <svg
          viewBox={SVG_VIEWBOX}
          preserveAspectRatio="xMidYMid meet"
          className="pointer-events-none block h-full w-full"
          {...(interactive
            ? { role: "img", "aria-label": svgLabel }
            : { "aria-hidden": true })}
        >
          {children}
        </svg>
      </span>
    </span>
  );
}

const LAYER_Y: Readonly<Record<ReleaseLayerId, number>> = {
  "base-os": 44,
  "app-packages": 98,
  "ci-secrets": 152,
};

export function ReleaseSecurityVisual({ interactive = false }: VisualProps) {
  const [selectedLayer, setSelectedLayer] =
    useState<ReleaseLayerId>("base-os");
  const reducedMotion = usePrefersReducedMotion();
  const markerPrefix = useId();
  const terracottaMarker = `${markerPrefix}-terracotta`;
  const healthyMarker = `${markerPrefix}-healthy`;
  const mutedMarker = `${markerPrefix}-muted`;

  const illustrationTransition = getIllustrationTransition(reducedMotion);
  const pathTransition = getPathTransition(reducedMotion);

  const activeId: ReleaseLayerId = interactive ? selectedLayer : "base-os";
  const activeSpec = RELEASE_LAYER_MAP[activeId];

  const activeLayerCenterY = LAYER_Y[activeId] + 22;
  const isBlocked = activeSpec.isFlagged;
  const connectorPath = `M 135 ${String(activeLayerCenterY)} L 156 ${String(activeLayerCenterY)} L 156 110 L 170 110`;

  const frame = (
    <DiagramFrame
      title="Container image gate"
      statusLabel={isBlocked ? "Publish blocked" : "Gate verified"}
      statusTone={isBlocked ? "alert" : "healthy"}
      interactive={interactive}
      svgLabel={`Illustrative container image scan diagram. Selected layer: ${activeSpec.label}, status: ${activeSpec.badge}, publish gate: ${activeSpec.gateStatus}.`}
    >
      <ArrowMarkerDefs
        terracottaId={terracottaMarker}
        healthyId={healthyMarker}
        mutedId={mutedMarker}
      />

      {/* Cutaway Container Image Shell */}
      <rect
        x={8}
        y={12}
        width={134}
        height={196}
        rx={10}
        fill="var(--surface-subtle)"
        stroke="var(--border-strong)"
        strokeWidth={1.2}
        strokeDasharray="4 3"
      />
      <text
        x={18}
        y={31}
        fontSize={12.5}
        className="fill-muted-foreground font-mono font-semibold"
      >
        Image layers
      </text>

      {RELEASE_LAYER_SPECS.map((layer) => {
        const y = LAYER_Y[layer.id];
        const isActive = layer.id === activeId;
        return (
          <motion.g
            key={layer.id}
            animate={{ opacity: isActive ? 1 : 0.78 }}
            transition={illustrationTransition}
          >
            <rect
              x={15}
              y={y}
              width={120}
              height={44}
              rx={7}
              fill={isActive ? "var(--accent)" : "var(--surface-elevated)"}
              stroke={isActive ? "var(--primary)" : "var(--border-strong)"}
              strokeWidth={isActive ? 1.8 : 1}
            />
            <text
              x={23}
              y={y + 18}
              fontSize={13}
              className="fill-foreground font-semibold"
            >
              {layer.label}
            </text>
            <text
              x={23}
              y={y + 34}
              fontSize={11.5}
              className={
                isActive
                  ? "fill-accent-foreground font-mono font-semibold"
                  : "fill-muted-foreground font-mono"
              }
            >
              {layer.badge}
            </text>
          </motion.g>
        );
      })}

      {/* Active Layer -> Scanner Path */}
      <motion.path
        d={connectorPath}
        fill="none"
        stroke="var(--primary)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        markerEnd={`url(#${terracottaMarker})`}
        initial={false}
        animate={{ d: connectorPath }}
        transition={pathTransition}
      />

      {/* Scanner Node */}
      <rect
        x={172}
        y={66}
        width={76}
        height={88}
        rx={9}
        fill="var(--surface-elevated)"
        stroke="var(--border-strong)"
        strokeWidth={1.3}
      />
      <ShieldCheck
        x={202}
        y={76}
        width={16}
        height={16}
        className="text-accent-foreground"
      />
      <text
        x={210}
        y={109}
        textAnchor="middle"
        fontSize={13}
        className="fill-foreground font-semibold"
      >
        Trivy /
      </text>
      <text
        x={210}
        y={125}
        textAnchor="middle"
        fontSize={13}
        className="fill-foreground font-semibold"
      >
        Gitleaks
      </text>
      <text
        x={210}
        y={142}
        textAnchor="middle"
        fontSize={11.5}
        className="fill-muted-foreground font-mono"
      >
        Gate
      </text>

      {/* Scanner -> Publish Path */}
      <line
        x1={248}
        y1={110}
        x2={266}
        y2={110}
        stroke={isBlocked ? "var(--primary)" : "currentColor"}
        strokeWidth={2}
        strokeDasharray={isBlocked ? "3 3" : "none"}
        className={cn(!isBlocked && "text-[#166534] dark:text-[#4ade80]")}
        markerEnd={
          isBlocked ? `url(#${terracottaMarker})` : `url(#${healthyMarker})`
        }
      />

      {/* Publish Gate Node */}
      <motion.g
        initial={false}
        animate={{ scale: 1 }}
        transition={illustrationTransition}
      >
        <rect
          x={268}
          y={72}
          width={76}
          height={76}
          rx={9}
          fill={isBlocked ? "var(--accent)" : "var(--surface-elevated)"}
          stroke={isBlocked ? "var(--primary)" : "currentColor"}
          strokeWidth={1.8}
          className={cn(!isBlocked && "text-[#166534] dark:text-[#4ade80]")}
        />
        {isBlocked ? (
          <Lock
            x={298}
            y={82}
            width={16}
            height={16}
            className="text-accent-foreground"
          />
        ) : (
          <ShieldCheck
            x={298}
            y={82}
            width={16}
            height={16}
            className="text-[#166534] dark:text-[#4ade80]"
          />
        )}
        <text
          x={306}
          y={114}
          textAnchor="middle"
          fontSize={13}
          className="fill-foreground font-semibold"
        >
          Publish
        </text>
        <text
          x={306}
          y={134}
          textAnchor="middle"
          fontSize={11.5}
          className={
            isBlocked
              ? "fill-accent-foreground font-mono font-semibold"
              : "fill-[#166534] font-mono font-semibold dark:fill-[#4ade80]"
          }
        >
          {activeSpec.gateStatus}
        </text>
      </motion.g>
    </DiagramFrame>
  );

  if (!interactive) {
    return frame;
  }

  return (
    <div className="flex flex-col gap-3">
      {frame}

      <div
        role="group"
        aria-label="Inspect container image layers"
        className="flex flex-wrap gap-2"
      >
        {RELEASE_LAYER_SPECS.map((layer) => {
          const pressed = layer.id === activeId;
          return (
            <button
              key={layer.id}
              type="button"
              aria-pressed={pressed}
              onClick={() => {
                setSelectedLayer(layer.id);
              }}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors",
                pressed
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border-strong bg-surface-elevated text-foreground hover:border-primary/60 hover:bg-secondary"
              )}
            >
              {layer.isFlagged ? (
                <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
              )}
              <span>{layer.label}</span>
            </button>
          );
        })}
      </div>

      <div
        aria-live="polite"
        className="rounded-xl border border-border bg-surface-subtle/80 p-3.5 text-sm leading-relaxed text-foreground"
      >
        <p className="m-0 mb-1 font-mono text-xs font-semibold uppercase tracking-wider text-accent-foreground">
          {activeSpec.label} · {activeSpec.badge}
        </p>
        <p className="prose-measure m-0 text-pretty text-muted-foreground">
          {activeSpec.remediation}
        </p>
      </div>

      <div>
        <a
          href="#release-scan"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border-strong bg-background px-4 py-2 text-sm font-semibold text-foreground no-underline! transition-colors hover:border-primary hover:text-primary! focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span>Open Scan simulation</span>
          <ArrowUpRight
            className="size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
        </a>
      </div>
    </div>
  );
}

export function AwsBoundaryVisual({ interactive = false }: VisualProps) {
  const [selectedRole, setSelectedRole] = useState<AwsRoleId>("operator");
  const reducedMotion = usePrefersReducedMotion();
  const markerPrefix = useId();
  const terracottaMarker = `${markerPrefix}-terracotta`;
  const healthyMarker = `${markerPrefix}-healthy`;
  const mutedMarker = `${markerPrefix}-muted`;

  const illustrationTransition = getIllustrationTransition(reducedMotion);
  const pathTransition = getPathTransition(reducedMotion);

  const activeId: AwsRoleId = interactive ? selectedRole : "operator";
  const activeSpec = AWS_ROLE_MAP[activeId];
  const isServiceRole = activeId === "service";

  const frame = (
    <DiagramFrame
      title="VPC & IAM boundary"
      statusLabel={activeSpec.badge}
      statusTone="healthy"
      interactive={interactive}
      svgLabel={`Illustrative AWS VPC and IAM boundary map. Selected identity: ${activeSpec.label}. ${activeSpec.permissionSummary}`}
    >
      <ArrowMarkerDefs
        terracottaId={terracottaMarker}
        healthyId={healthyMarker}
        mutedId={mutedMarker}
      />

      {/* Outer VPC Boundary */}
      <rect
        x={10}
        y={12}
        width={332}
        height={196}
        rx={10}
        fill="var(--surface-subtle)"
        stroke="var(--border-strong)"
        strokeWidth={1.2}
        strokeDasharray="5 3"
      />
      <text
        x={20}
        y={31}
        fontSize={12.5}
        className="fill-muted-foreground font-mono font-semibold"
      >
        VPC boundary
      </text>

      {/* Identity Node */}
      <rect
        x={20}
        y={76}
        width={86}
        height={72}
        rx={9}
        fill="var(--accent)"
        stroke="var(--primary)"
        strokeWidth={1.8}
      />
      <text
        x={63}
        y={102}
        textAnchor="middle"
        fontSize={13}
        className="fill-foreground font-semibold"
      >
        {isServiceRole ? "Service" : "Operator"}
      </text>
      <text
        x={63}
        y={118}
        textAnchor="middle"
        fontSize={13}
        className="fill-foreground font-semibold"
      >
        role
      </text>
      <text
        x={63}
        y={137}
        textAnchor="middle"
        fontSize={11.5}
        className="fill-accent-foreground font-mono font-semibold"
      >
        Identity
      </text>

      {/* Identity -> IAM Boundary */}
      <motion.path
        d="M 106 112 L 128 112"
        fill="none"
        stroke="var(--primary)"
        strokeWidth={2.2}
        markerEnd={`url(#${terracottaMarker})`}
        transition={pathTransition}
      />

      {/* IAM Boundary Gate */}
      <rect
        x={130}
        y={58}
        width={92}
        height={108}
        rx={9}
        fill="var(--surface-elevated)"
        stroke="currentColor"
        strokeWidth={1.6}
        className="text-[#166534] dark:text-[#4ade80]"
      />
      <ShieldCheck
        x={168}
        y={68}
        width={16}
        height={16}
        className="text-[#166534] dark:text-[#4ade80]"
      />
      <text
        x={176}
        y={101}
        textAnchor="middle"
        fontSize={13}
        className="fill-foreground font-semibold"
      >
        IAM
      </text>
      <text
        x={176}
        y={118}
        textAnchor="middle"
        fontSize={13}
        className="fill-foreground font-semibold"
      >
        Boundary
      </text>
      <text
        x={176}
        y={144}
        textAnchor="middle"
        fontSize={11.5}
        className="fill-[#166534] font-mono font-semibold dark:fill-[#4ade80]"
      >
        Least-priv
      </text>

      {/* IAM Boundary -> Compute (EC2) */}
      <motion.path
        d="M 222 92 L 233 92 L 233 66 L 244 66"
        fill="none"
        stroke="var(--primary)"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        markerEnd={`url(#${terracottaMarker})`}
        animate={{ opacity: 1 }}
        transition={pathTransition}
      />

      {/* IAM Boundary -> Storage (S3) */}
      <motion.path
        d="M 222 132 L 233 132 L 233 158 L 244 158"
        fill="none"
        stroke={isServiceRole ? "var(--primary)" : "var(--border-strong)"}
        strokeWidth={isServiceRole ? 2.2 : 1.4}
        strokeDasharray={isServiceRole ? "none" : "4 3"}
        strokeLinecap="round"
        strokeLinejoin="round"
        markerEnd={
          isServiceRole ? `url(#${terracottaMarker})` : `url(#${mutedMarker})`
        }
        animate={{ opacity: isServiceRole ? 1 : 0.7 }}
        transition={pathTransition}
      />

      {/* Compute (EC2) Node */}
      <motion.g animate={{ opacity: 1 }} transition={illustrationTransition}>
        <rect
          x={246}
          y={30}
          width={88}
          height={72}
          rx={9}
          fill="var(--accent)"
          stroke="var(--primary)"
          strokeWidth={1.8}
        />
        <text
          x={290}
          y={54}
          textAnchor="middle"
          fontSize={13}
          className="fill-foreground font-semibold"
        >
          Compute
        </text>
        <text
          x={290}
          y={70}
          textAnchor="middle"
          fontSize={13}
          className="fill-foreground font-semibold"
        >
          (EC2)
        </text>
        <text
          x={290}
          y={90}
          textAnchor="middle"
          fontSize={11.5}
          className="fill-accent-foreground font-mono font-semibold"
        >
          {isServiceRole ? "Workload" : "Scoped"}
        </text>
      </motion.g>

      {/* Storage (S3) Node */}
      <motion.g
        animate={{ opacity: isServiceRole ? 1 : 0.72 }}
        transition={illustrationTransition}
      >
        <rect
          x={246}
          y={122}
          width={88}
          height={72}
          rx={9}
          fill={isServiceRole ? "var(--accent)" : "var(--surface-elevated)"}
          stroke={isServiceRole ? "var(--primary)" : "var(--border-strong)"}
          strokeWidth={isServiceRole ? 1.8 : 1.1}
        />
        <text
          x={290}
          y={146}
          textAnchor="middle"
          fontSize={13}
          className="fill-foreground font-semibold"
        >
          Storage
        </text>
        <text
          x={290}
          y={162}
          textAnchor="middle"
          fontSize={13}
          className="fill-foreground font-semibold"
        >
          (S3)
        </text>
        <text
          x={290}
          y={182}
          textAnchor="middle"
          fontSize={11.5}
          className={
            isServiceRole
              ? "fill-accent-foreground font-mono font-semibold"
              : "fill-muted-foreground font-mono"
          }
        >
          {isServiceRole ? "Prefix R/W" : "Blocked"}
        </text>
      </motion.g>
    </DiagramFrame>
  );

  if (!interactive) {
    return frame;
  }

  return (
    <div className="flex flex-col gap-3">
      {frame}

      <div
        role="group"
        aria-label="Select AWS IAM role path"
        className="flex flex-wrap gap-2"
      >
        {AWS_ROLE_SPECS.map((role) => {
          const pressed = role.id === activeId;
          return (
            <button
              key={role.id}
              type="button"
              aria-pressed={pressed}
              onClick={() => {
                setSelectedRole(role.id);
              }}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors",
                pressed
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border-strong bg-surface-elevated text-foreground hover:border-primary/60 hover:bg-secondary"
              )}
            >
              <span>{role.label}</span>
            </button>
          );
        })}
      </div>

      <p
        aria-live="polite"
        className="prose-measure m-0 rounded-xl border border-border bg-surface-subtle/80 p-3.5 text-sm leading-relaxed text-pretty text-muted-foreground"
      >
        {activeSpec.permissionSummary}
      </p>
    </div>
  );
}

const HOP_COORDS: Readonly<
  Record<NetworkHopId, { readonly x: number; readonly y: number }>
> = {
  dns: { x: 14, y: 20 },
  firewall: { x: 192, y: 20 },
  proxy: { x: 14, y: 128 },
  app: { x: 192, y: 128 },
};

export function NetworkRoutingVisual({ interactive = false }: VisualProps) {
  const [selectedHop, setSelectedHop] = useState<NetworkHopId>("proxy");
  const reducedMotion = usePrefersReducedMotion();
  const markerPrefix = useId();
  const terracottaMarker = `${markerPrefix}-terracotta`;
  const healthyMarker = `${markerPrefix}-healthy`;
  const mutedMarker = `${markerPrefix}-muted`;

  const illustrationTransition = getIllustrationTransition(reducedMotion);
  const pathTransition = getPathTransition(reducedMotion);

  const activeId: NetworkHopId = interactive ? selectedHop : "proxy";
  const activeSpec = NETWORK_HOP_MAP[activeId];

  const frame = (
    <DiagramFrame
      title="4-hop request trace"
      statusLabel="Hop 03 fault"
      statusTone="alert"
      interactive={interactive}
      svgLabel={`Illustrative 4-hop routing path from 01 DNS to 04 App. Fault at 03 Proxy (TLS). Currently inspecting: ${activeSpec.nodeLabel}.`}
    >
      <ArrowMarkerDefs
        terracottaId={terracottaMarker}
        healthyId={healthyMarker}
        mutedId={mutedMarker}
      />

      {/* 01 DNS -> 02 Firewall */}
      <motion.path
        d="M 160 56 L 190 56"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        className="text-[#166534] dark:text-[#4ade80]"
        markerEnd={`url(#${healthyMarker})`}
        transition={pathTransition}
      />

      {/* 02 Firewall -> 03 Proxy (TLS) */}
      <motion.path
        d="M 265 92 L 265 110 L 87 110 L 87 126"
        fill="none"
        stroke="var(--primary)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        markerEnd={`url(#${terracottaMarker})`}
        transition={pathTransition}
      />

      {/* 03 Proxy (TLS) -> 04 App (stalled dashed) */}
      <motion.path
        d="M 160 164 L 190 164"
        fill="none"
        stroke="var(--border-strong)"
        strokeWidth={1.6}
        strokeDasharray="4 3"
        markerEnd={`url(#${mutedMarker})`}
        transition={pathTransition}
      />

      {NETWORK_HOP_SPECS.map((hop) => {
        const coords = HOP_COORDS[hop.id];
        const isSelected = hop.id === activeId;
        const isFault = hop.isFault;
        const isHealthy = !isFault && hop.id !== "app";

        return (
          <motion.g
            key={hop.id}
            animate={{ opacity: isSelected || isFault ? 1 : 0.85 }}
            transition={illustrationTransition}
          >
            <rect
              x={coords.x}
              y={coords.y}
              width={146}
              height={72}
              rx={9}
              fill={
                isSelected || isFault
                  ? "var(--accent)"
                  : "var(--surface-elevated)"
              }
              stroke={
                isSelected || isFault
                  ? "var(--primary)"
                  : isHealthy
                    ? "currentColor"
                    : "var(--border-strong)"
              }
              strokeWidth={isSelected ? 2.1 : isFault ? 1.8 : 1.2}
              className={cn(
                !isSelected &&
                  !isFault &&
                  isHealthy &&
                  "text-[#166534]/55 dark:text-[#4ade80]/55"
              )}
            />

            {isFault ? (
              <AlertTriangle
                x={coords.x + 11}
                y={coords.y + 12}
                width={14}
                height={14}
                className="text-accent-foreground"
              />
            ) : isHealthy ? (
              <ShieldCheck
                x={coords.x + 11}
                y={coords.y + 12}
                width={14}
                height={14}
                className="text-[#166534] dark:text-[#4ade80]"
              />
            ) : (
              <Lock
                x={coords.x + 11}
                y={coords.y + 12}
                width={14}
                height={14}
                className="text-muted-foreground"
              />
            )}

            <text
              x={coords.x + 30}
              y={coords.y + 24}
              fontSize={13}
              className="fill-foreground font-semibold"
            >
              {hop.nodeLabel}
            </text>

            <text
              x={coords.x + 11}
              y={coords.y + 46}
              fontSize={11.5}
              className={
                isFault || isSelected
                  ? "fill-accent-foreground font-mono font-semibold"
                  : isHealthy
                    ? "fill-[#166534] font-mono font-medium dark:fill-[#4ade80]"
                    : "fill-muted-foreground font-mono"
              }
            >
              {hop.statusBadge}
            </text>

            {isSelected && !isFault && (
              <text
                x={coords.x + 11}
                y={coords.y + 62}
                fontSize={10.5}
                className="fill-accent-foreground font-mono font-semibold"
              >
                Inspecting
              </text>
            )}
          </motion.g>
        );
      })}
    </DiagramFrame>
  );

  if (!interactive) {
    return frame;
  }

  return (
    <div className="flex flex-col gap-3">
      {frame}

      <div
        role="group"
        aria-label="Inspect request routing hops"
        className="flex flex-wrap gap-2"
      >
        {NETWORK_HOP_SPECS.map((hop) => {
          const pressed = hop.id === activeId;
          return (
            <button
              key={hop.id}
              type="button"
              aria-pressed={pressed}
              onClick={() => {
                setSelectedHop(hop.id);
              }}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors",
                pressed
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border-strong bg-surface-elevated text-foreground hover:border-primary/60 hover:bg-secondary"
              )}
            >
              {hop.isFault && (
                <AlertTriangle
                  className="size-3.5 shrink-0 text-accent-foreground"
                  aria-hidden="true"
                />
              )}
              <span>{hop.shortLabel}</span>
            </button>
          );
        })}
      </div>

      <div
        aria-live="polite"
        className="rounded-xl border border-border bg-surface-subtle/80 p-3.5 text-sm leading-relaxed"
      >
        <p className="m-0 mb-1 font-mono text-xs font-semibold uppercase tracking-wider text-accent-foreground">
          {activeSpec.nodeLabel} · {activeSpec.faultNote}
        </p>
        <p className="prose-measure m-0 mb-1.5 text-pretty text-foreground">
          {activeSpec.diagnosticCheck}
        </p>
        <p className="prose-measure m-0 text-pretty text-muted-foreground">
          <strong className="font-semibold text-foreground">Confirm: </strong>
          {activeSpec.confirmation}
        </p>
      </div>
    </div>
  );
}

export function CaseIllustrationPreview({
  storyId,
}: {
  readonly storyId: string;
}) {
  switch (storyId) {
    case "gated-gitlab-cicd-dotnet":
      return <ReleaseSecurityVisual />;
    case "aws-iac-iam-security":
      return <AwsBoundaryVisual />;
    case "network-security-platform-services":
      return <NetworkRoutingVisual />;
    default:
      return null;
  }
}

export function CaseIllustrationInteractive({
  storyId,
}: {
  readonly storyId: string;
}) {
  switch (storyId) {
    case "gated-gitlab-cicd-dotnet":
      return <ReleaseSecurityVisual interactive />;
    case "aws-iac-iam-security":
      return <AwsBoundaryVisual interactive />;
    case "network-security-platform-services":
      return <NetworkRoutingVisual interactive />;
    default:
      return null;
  }
}
