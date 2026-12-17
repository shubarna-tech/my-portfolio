"use client";

import { useId } from "react";
import type { ToolkitTask } from "@/data/portfolio";

interface ClayDefsProps {
  prefix: string;
}

/**
 * Shared matte claymorphism SVG definitions:
 * - Upper-left diffuse lighting
 * - Soft ivory server clay & matte blue release package clay
 * - Subtle handmade clay grain via feTurbulence
 * - Grounded contact shadow (no neon glow, no glossy glass)
 */
export function ClayDefs({ prefix }: ClayDefsProps) {
  return (
    <defs>
      <linearGradient id={`${prefix}-stage`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="var(--clay-stage)" />
        <stop offset="100%" stopColor="var(--clay-stage-edge)" />
      </linearGradient>

      <linearGradient id={`${prefix}-ivory-top`} x1="15%" y1="10%" x2="85%" y2="90%">
        <stop offset="0%" stopColor="var(--clay-ivory-hi)" />
        <stop offset="65%" stopColor="var(--clay-ivory-mid)" />
        <stop offset="100%" stopColor="var(--clay-ivory-lo)" />
      </linearGradient>

      <linearGradient id={`${prefix}-ivory-front`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="var(--clay-ivory-mid)" />
        <stop offset="100%" stopColor="var(--clay-ivory-side)" />
      </linearGradient>

      <linearGradient id={`${prefix}-blue-top`} x1="12%" y1="8%" x2="88%" y2="92%">
        <stop offset="0%" stopColor="var(--clay-blue-hi)" />
        <stop offset="55%" stopColor="var(--clay-blue-mid)" />
        <stop offset="100%" stopColor="var(--clay-blue-lo)" />
      </linearGradient>

      <linearGradient id={`${prefix}-blue-side`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="var(--clay-blue-mid)" />
        <stop offset="100%" stopColor="var(--clay-blue-lo)" />
      </linearGradient>

      <filter id={`${prefix}-contact`} x="-20%" y="-30%" width="140%" height="180%">
        <feGaussianBlur stdDeviation="10" />
      </filter>

      <filter id={`${prefix}-soft`} x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="var(--clay-shadow)" />
      </filter>

      <filter id={`${prefix}-grain`} x="0%" y="0%" width="100%" height="100%">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.85"
          numOctaves="2"
          stitchTiles="stitch"
          result="noise"
        />
        <feColorMatrix
          type="matrix"
          values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.032 0"
          in="noise"
          result="tint"
        />
        <feComposite in="tint" in2="SourceGraphic" operator="atop" />
      </filter>
    </defs>
  );
}

/**
 * Reusable grounded matte-ivory clay server block.
 */
export function ClayServer({
  prefix,
  x = 0,
  y = 0,
  scale = 1,
}: {
  prefix: string;
  x?: number;
  y?: number;
  scale?: number;
}) {
  return (
    <g transform={`translate(${String(x)} ${String(y)}) scale(${String(scale)})`}>
      {/* Grounded contact shadow */}
      <ellipse
        cx="118"
        cy="170"
        rx="104"
        ry="22"
        fill="var(--clay-shadow)"
        filter={`url(#${prefix}-contact)`}
      />

      {/* Rounded clay server body */}
      <g filter={`url(#${prefix}-soft)`}>
        {/* Lower bevel */}
        <rect
          x="18"
          y="36"
          width="200"
          height="132"
          rx="28"
          fill={`url(#${prefix}-ivory-front)`}
        />
        {/* Upper diffuse-lit clay face */}
        <rect
          x="18"
          y="22"
          width="200"
          height="132"
          rx="28"
          fill={`url(#${prefix}-ivory-top)`}
        />
        {/* Subtle upper-left specular bevel rim */}
        <rect
          x="20"
          y="24"
          width="196"
          height="128"
          rx="26"
          fill="none"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.5"
        />

        {/* Recessed drive bay 1 */}
        <rect
          x="42"
          y="48"
          width="152"
          height="28"
          rx="11"
          fill="var(--clay-ivory-side)"
          opacity="0.72"
        />
        <rect
          x="44"
          y="50"
          width="148"
          height="24"
          rx="9"
          fill="var(--clay-ivory-lo)"
          opacity="0.65"
        />
        <circle cx="62" cy="62" r="4.5" fill="var(--clay-blue-mid)" />
        <rect
          x="78"
          y="59.5"
          width="66"
          height="5"
          rx="2.5"
          fill="var(--clay-ivory-side)"
        />

        {/* Recessed drive bay 2 */}
        <rect
          x="42"
          y="90"
          width="152"
          height="28"
          rx="11"
          fill="var(--clay-ivory-side)"
          opacity="0.72"
        />
        <rect
          x="44"
          y="92"
          width="148"
          height="24"
          rx="9"
          fill="var(--clay-ivory-lo)"
          opacity="0.65"
        />
        <circle cx="62" cy="104" r="4.5" fill="var(--clay-blue-hi)" opacity="0.85" />
        <rect
          x="78"
          y="101.5"
          width="88"
          height="5"
          rx="2.5"
          fill="var(--clay-ivory-side)"
        />
      </g>
    </g>
  );
}

/**
 * Reusable grounded matte-blue clay release package with recessed check mark.
 */
export function ClayPackage({
  prefix,
  x = 0,
  y = 0,
  scale = 1,
  showCheck = true,
}: {
  prefix: string;
  x?: number;
  y?: number;
  scale?: number;
  showCheck?: boolean;
}) {
  return (
    <g transform={`translate(${String(x)} ${String(y)}) scale(${String(scale)})`}>
      {/* Contact shadow */}
      <ellipse
        cx="66"
        cy="126"
        rx="58"
        ry="15"
        fill="var(--clay-shadow)"
        filter={`url(#${prefix}-contact)`}
      />

      <g filter={`url(#${prefix}-soft)`}>
        {/* Lower clay bevel */}
        <rect
          x="12"
          y="22"
          width="108"
          height="102"
          rx="26"
          fill={`url(#${prefix}-blue-side)`}
        />
        {/* Upper diffuse-lit clay face */}
        <rect
          x="12"
          y="12"
          width="108"
          height="100"
          rx="26"
          fill={`url(#${prefix}-blue-top)`}
        />
        <rect
          x="14"
          y="14"
          width="104"
          height="96"
          rx="24"
          fill="none"
          stroke="rgba(255,255,255,0.3)"
          strokeWidth="1.5"
        />

        {/* Subtle clay package seam */}
        <line
          x1="46"
          y1="14"
          x2="86"
          y2="14"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {showCheck ? (
          <g>
            {/* Recessed check well */}
            <circle cx="66" cy="62" r="24" fill="var(--clay-blue-lo)" opacity="0.6" />
            <circle cx="66" cy="64" r="21" fill="var(--clay-check-well)" />
            <path
              d="M56.5 64.5 L63 71 L76.5 56.5"
              fill="none"
              stroke="var(--clay-check-stroke)"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        ) : (
          <rect
            x="40"
            y="54"
            width="52"
            height="16"
            rx="8"
            fill="rgba(255,255,255,0.22)"
          />
        )}
      </g>
    </g>
  );
}

/**
 * Quiet, grounded Hero Clay Scene:
 * Soft ivory server, blue release package, and recessed check mark resting on one matte surface.
 * Zero ambient loops, zero pointer tilt, zero floating icons.
 */
export function HeroClayScene() {
  const prefix = "hero-clay";
  return (
    <figure className="m-0 w-full">
      <div className="relative overflow-hidden rounded-[28px] border border-border bg-[var(--clay-stage)] p-4 sm:p-6">
        <svg
          viewBox="0 0 540 360"
          className="block h-auto w-full"
          role="img"
          aria-label="Matte clay illustration of a soft ivory server and a blue release package with a recessed check mark resting together on a single surface."
        >
          <ClayDefs prefix={prefix} />

          {/* Single grounded stage surface */}
          <rect
            x="0"
            y="0"
            width="540"
            height="360"
            rx="20"
            fill={`url(#${prefix}-stage)`}
          />
          <line
            x1="44"
            y1="274"
            x2="496"
            y2="274"
            stroke="var(--border)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Soft clay connector bar linking package and server on the same surface */}
          <rect
            x="224"
            y="214"
            width="92"
            height="14"
            rx="7"
            fill="var(--clay-ivory-lo)"
          />
          <circle cx="270" cy="221" r="4" fill="var(--clay-blue-mid)" />

          {/* Grounded ivory clay server (left-center) */}
          <ClayServer prefix={prefix} x={58} y={96} scale={1.06} />

          {/* Grounded blue clay release package with recessed check mark (right) */}
          <ClayPackage prefix={prefix} x={326} y={142} scale={1.08} showCheck />

          {/* Subtle handmade matte clay grain overlay */}
          <rect
            x="0"
            y="0"
            width="540"
            height="360"
            rx="20"
            fill="transparent"
            filter={`url(#${prefix}-grain)`}
            pointerEvents="none"
          />
        </svg>
      </div>
    </figure>
  );
}

/**
 * Reusable Claymorphism illustration for Toolkit's four tasks,
 * maintaining visual continuity with the same ivory server and blue release package.
 */
export function ToolkitClayScene({ variant }: { variant: ToolkitTask["id"] }) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const prefix = `tk-${safeId}-${variant}`;

  const ariaDescriptions: Record<ToolkitTask["id"], string> = {
    cloud:
      "Clay illustration of cloud compute and scoped access blocks provisioning the ivory server.",
    cicd:
      "Clay illustration of the blue release package passing through a recessed check mark gate before reaching the ivory server.",
    containers:
      "Clay illustration of stacked matte clay container modules running consistently on the ivory server.",
    monitoring:
      "Clay illustration of the ivory server sending service logs and host metrics into one aligned reading frame.",
    security:
      "Clay illustration of a matte clay firewall gate and reverse proxy channel routing traffic safely to the ivory server.",
    automation:
      "Clay illustration of repeatable infrastructure blueprints linked to the ivory server.",
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-[var(--clay-stage)] p-3">
      <svg
        viewBox="0 0 460 220"
        className="block h-auto w-full"
        role="img"
        aria-label={ariaDescriptions[variant]}
      >
        <ClayDefs prefix={prefix} />
        <rect
          x="0"
          y="0"
          width="460"
          height="220"
          rx="14"
          fill={`url(#${prefix}-stage)`}
        />
        <line
          x1="30"
          y1="176"
          x2="430"
          y2="176"
          stroke="var(--border)"
          strokeWidth="1.5"
        />

        {variant === "monitoring" ? (
          <>
            <ClayServer prefix={prefix} x={24} y={42} scale={0.76} />
            <path
              d="M206 96 H262"
              stroke="var(--clay-blue-mid)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M206 132 H262"
              stroke="var(--clay-ivory-side)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {/* Aligned clay reading tile */}
            <g filter={`url(#${prefix}-soft)`}>
              <rect
                x="266"
                y="46"
                width="164"
                height="122"
                rx="22"
                fill={`url(#${prefix}-ivory-top)`}
              />
              <path
                d="M286 92 C304 92, 310 72, 326 72 C342 72, 348 96, 366 96 C384 96, 392 84, 410 84"
                fill="none"
                stroke="var(--clay-blue-mid)"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <path
                d="M286 136 C308 136, 314 126, 330 120 C346 114, 356 140, 376 136 C392 132, 398 134, 410 134"
                fill="none"
                stroke="var(--clay-check-stroke)"
                strokeWidth="3.5"
                strokeLinecap="round"
                opacity="0.7"
              />
              <line
                x1="336"
                y1="62"
                x2="336"
                y2="152"
                stroke="var(--clay-blue-lo)"
                strokeWidth="2.5"
                strokeDasharray="4 4"
              />
              <circle cx="336" cy="79" r="5" fill="var(--clay-blue-mid)" />
              <circle cx="336" cy="121" r="5" fill="var(--clay-blue-mid)" />
            </g>
          </>
        ) : null}

        {variant === "cicd" ? (
          <>
            <ClayPackage prefix={prefix} x={28} y={62} scale={0.86} showCheck />
            <path
              d="M156 118 H238"
              stroke="var(--clay-blue-mid)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <polygon points="236,111 248,118 236,125" fill="var(--clay-blue-mid)" />
            <ClayServer prefix={prefix} x={252} y={42} scale={0.78} />
          </>
        ) : null}

        {variant === "cloud" || variant === "automation" ? (
          <>
            {/* Repeatable IaC clay blocks */}
            <g filter={`url(#${prefix}-soft)`}>
              <rect
                x="36"
                y="62"
                width="108"
                height="48"
                rx="16"
                fill={`url(#${prefix}-blue-top)`}
              />
              <rect
                x="56"
                y="82"
                width="68"
                height="8"
                rx="4"
                fill="rgba(255,255,255,0.45)"
              />
              <rect
                x="36"
                y="120"
                width="108"
                height="48"
                rx="16"
                fill={`url(#${prefix}-ivory-top)`}
              />
              <circle cx="62" cy="144" r="9" fill="var(--clay-check-well)" />
              <rect
                x="80"
                y="140"
                width="46"
                height="8"
                rx="4"
                fill="var(--clay-ivory-side)"
              />
            </g>
            <path
              d="M160 116 H236"
              stroke="var(--clay-blue-mid)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <ClayServer prefix={prefix} x={246} y={42} scale={0.78} />
          </>
        ) : null}

        {variant === "security" ? (
          <>
            {/* Matte clay perimeter gate */}
            <g filter={`url(#${prefix}-soft)`}>
              <rect
                x="38"
                y="56"
                width="82"
                height="112"
                rx="22"
                fill={`url(#${prefix}-blue-top)`}
              />
              <rect
                x="62"
                y="82"
                width="34"
                height="60"
                rx="17"
                fill="var(--clay-check-well)"
              />
              <circle cx="79" cy="112" r="7" fill="var(--clay-blue-mid)" />
            </g>
            {/* Segmented tunnel path */}
            <path
              d="M134 112 H234"
              stroke="var(--clay-blue-mid)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray="10 8"
            />
            <ClayServer prefix={prefix} x={244} y={42} scale={0.78} />
          </>
        ) : null}
        {variant === "containers" ? (
          <>
            <ClayPackage prefix={prefix} x={24} y={56} scale={0.74} showCheck />
            <ClayPackage prefix={prefix} x={118} y={56} scale={0.74} showCheck={false} />
            <path
              d="M214 114 H246"
              stroke="var(--clay-blue-mid)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <ClayServer prefix={prefix} x={248} y={42} scale={0.78} />
          </>
        ) : null}
      </svg>
    </div>
  );
}
