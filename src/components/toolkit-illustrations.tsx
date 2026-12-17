"use client";

import { useId } from "react";
import { motion } from "motion/react";
import type { ToolkitTask } from "@/data/portfolio";
import { getIllustrationTransition, getPathTransition } from "@/lib/motion-tokens";

interface ToolkitIllustrationProps {
  readonly taskId: ToolkitTask["id"];
  readonly reducedMotion: boolean;
}

interface DiagramFrameMeta {
  readonly title: string;
}

const DIAGRAM_META: Readonly<Record<ToolkitTask["id"], DiagramFrameMeta>> = {
  cloud: { title: "CLOUD BOUNDARY" },
  cicd: { title: "RELEASE GATE" },
  containers: { title: "CONTAINER LAYERS" },
  monitoring: { title: "ALIGNED LOGS & METRICS" },
  security: { title: "FIREWALL PATH" },
  automation: { title: "SCHEDULED JOB" },
};

function CheckMark({
  x,
  y,
  color = "var(--healthy)",
}: {
  x: number;
  y: number;
  color?: string;
}) {
  return (
    <path
      d={["M", x - 3.5, y, "L", x - 1, y + 2.5, "L", x + 4, y - 2.5].join(" ")}
      fill="none"
      stroke={color}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

function CloudDiagram({
  reducedMotion,
  arrowPrimaryId,
  arrowHealthyId,
}: {
  reducedMotion: boolean;
  arrowPrimaryId: string;
  arrowHealthyId: string;
}) {
  const pathTransition = getPathTransition(reducedMotion);

  return (
    <g>
      {/* Outer dashed VPC / IAM perimeter */}
      <rect
        x="148"
        y="40"
        width="314"
        height="148"
        rx="14"
        fill="var(--background)"
        fillOpacity="0.45"
        stroke="var(--border-strong)"
        strokeWidth="1.5"
        strokeDasharray="5 4"
      />

      {/* VPC / IAM boundary badge */}
      <rect
        x="160"
        y="48"
        width="126"
        height="20"
        rx="6"
        fill="var(--surface-elevated)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      {/* Lock glyph (non-color marker) */}
      <rect
        x="168"
        y="56.5"
        width="7"
        height="5.5"
        rx="1.2"
        fill="none"
        stroke="var(--muted-foreground)"
        strokeWidth="1.2"
      />
      <path
        d="M 169.5 56.5 V 54.5 A 2 2 0 0 1 173.5 54.5 V 56.5"
        fill="none"
        stroke="var(--muted-foreground)"
        strokeWidth="1.2"
      />
      <text
        x="180"
        y="61.5"
        fill="var(--muted-foreground)"
        fontSize="9"
        fontWeight="600"
        letterSpacing="0.05em"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        VPC · IAM PERIMETER
      </text>

      {/* Ingress source node */}
      <rect
        x="18"
        y="84"
        width="82"
        height="52"
        rx="10"
        fill="var(--surface-elevated)"
        stroke="var(--border-strong)"
        strokeWidth="1.25"
      />
      <text
        x="59"
        y="106"
        textAnchor="middle"
        fill="var(--foreground)"
        fontSize="11"
        fontWeight="600"
      >
        Ingress
      </text>
      <text
        x="59"
        y="122"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="9.5"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        SG :443
      </text>

      {/* Terracotta ingress path */}
      <motion.path
        d="M 100 110 H 192"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2.2"
        markerEnd={`url(#${arrowPrimaryId})`}
        initial={reducedMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={pathTransition}
      />

      {/* Perimeter gate pill */}
      <rect
        x="121"
        y="99"
        width="54"
        height="22"
        rx="11"
        fill="var(--accent)"
        stroke="var(--primary)"
        strokeWidth="1.4"
      />
      <CheckMark x={132} y={110} color="var(--accent-foreground)" />
      <text
        x="154"
        y="113.5"
        textAnchor="middle"
        fill="var(--accent-foreground)"
        fontSize="8.5"
        fontWeight="700"
        letterSpacing="0.04em"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        ALLOW
      </text>

      {/* Compute node */}
      <rect
        x="196"
        y="80"
        width="108"
        height="60"
        rx="10"
        fill="var(--surface-elevated)"
        stroke="var(--primary)"
        strokeWidth="1.6"
      />
      <circle cx="291" cy="92" r="3.5" fill="var(--primary)" />
      <text
        x="210"
        y="104"
        fill="var(--foreground)"
        fontSize="11.5"
        fontWeight="600"
      >
        Compute
      </text>
      <text
        x="210"
        y="121"
        fill="var(--muted-foreground)"
        fontSize="9.5"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        EC2 · Linux VPS
      </text>

      {/* Internal IAM-scoped path */}
      <path
        d="M 304 110 H 340"
        fill="none"
        stroke="var(--healthy)"
        strokeWidth="1.8"
        markerEnd={`url(#${arrowHealthyId})`}
      />
      <text
        x="324"
        y="101"
        textAnchor="middle"
        fill="var(--healthy)"
        fontSize="8.5"
        fontWeight="600"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        IAM
      </text>

      {/* Storage node */}
      <rect
        x="344"
        y="80"
        width="104"
        height="60"
        rx="10"
        fill="var(--surface-elevated)"
        stroke="var(--border-strong)"
        strokeWidth="1.25"
      />
      <rect
        x="408"
        y="87"
        width="32"
        height="14"
        rx="7"
        fill="var(--healthy-bg)"
      />
      <CheckMark x={424} y={94} />
      <text
        x="358"
        y="104"
        fill="var(--foreground)"
        fontSize="11.5"
        fontWeight="600"
      >
        Storage
      </text>
      <text
        x="358"
        y="121"
        fill="var(--muted-foreground)"
        fontSize="9.5"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        S3 · Scoped role
      </text>

      {/* Footer note */}
      <text
        x="305"
        y="174"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="9.5"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        Least-privilege IAM roles · Consistent host firewall rules
      </text>
    </g>
  );
}

function CicdDiagram({
  reducedMotion,
  arrowId,
  arrowPrimaryId,
}: {
  reducedMotion: boolean;
  arrowId: string;
  arrowPrimaryId: string;
}) {
  const pathTransition = getPathTransition(reducedMotion);
  const stages = [
    { label: "Test", sub: ".NET unit", x: 18 },
    { label: "SAST", sub: "SonarQube", x: 100 },
    { label: "Trivy", sub: "CVE scan", x: 182 },
    { label: "Secrets", sub: "Gitleaks", x: 264 },
  ] as const;

  return (
    <g>
      {/* Grouping bracket over checks */}
      <path
        d="M 22 68 V 60 H 328 V 68"
        fill="none"
        stroke="var(--border-strong)"
        strokeWidth="1.2"
      />
      <rect
        x="114"
        y="50"
        width="122"
        height="18"
        rx="5"
        fill="var(--surface-subtle)"
      />
      <text
        x="175"
        y="62"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="9"
        fontWeight="600"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        4/4 PIPELINE CHECKS
      </text>

      {/* Check nodes + connectors */}
      {stages.map((stage, i) => {
        const prevStage = i > 0 ? stages[i - 1] : undefined;
        return (
          <g key={stage.label}>
            {prevStage ? (
              <line
                x1={prevStage.x + 68}
                y1="106"
                x2={stage.x - 3}
                y2="106"
                stroke="var(--border-strong)"
                strokeWidth="1.5"
                markerEnd={`url(#${arrowId})`}
              />
            ) : null}
          <rect
            x={stage.x}
            y="80"
            width="68"
            height="52"
            rx="9"
            fill="var(--surface-elevated)"
            stroke="var(--border-strong)"
            strokeWidth="1.25"
          />
          <circle cx={stage.x + 55} cy="91" r="6" fill="var(--healthy-bg)" />
          <CheckMark x={stage.x + 55} y={91} />
          <text
            x={stage.x + 10}
            y="104"
            fill="var(--foreground)"
            fontSize="11"
            fontWeight="600"
          >
            {stage.label}
          </text>
            <text
              x={stage.x + 10}
              y="120"
              fill="var(--muted-foreground)"
              fontSize="9"
              style={{ fontFamily: "var(--font-mono)" }}
            >
              {stage.sub}
            </text>
          </g>
        );
      })}

      {/* Terracotta gate rail */}
      <motion.path
        d="M 332 106 H 390"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2.2"
        markerEnd={`url(#${arrowPrimaryId})`}
        initial={reducedMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={pathTransition}
      />

      {/* Terracotta gate check node */}
      <rect
        x="345"
        y="83"
        width="34"
        height="46"
        rx="9"
        fill="var(--accent)"
        stroke="var(--primary)"
        strokeWidth="1.75"
      />
      <path
        d="M 362 93 L 370 96.5 V 103 C 370 108 366.5 112 362 114 C 357.5 112 354 108 354 103 V 96.5 Z"
        fill="var(--primary)"
        fillOpacity="0.16"
        stroke="var(--primary)"
        strokeWidth="1.4"
      />
      <CheckMark x={362} y={103} color="var(--primary)" />
      <text
        x="362"
        y="124"
        textAnchor="middle"
        fill="var(--accent-foreground)"
        fontSize="8"
        fontWeight="700"
        letterSpacing="0.04em"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        GATE
      </text>

      {/* Registry destination */}
      <rect
        x="394"
        y="80"
        width="68"
        height="52"
        rx="9"
        fill="var(--surface-elevated)"
        stroke="var(--border-strong)"
        strokeWidth="1.25"
      />
      <circle cx="449" cy="91" r="6" fill="var(--healthy-bg)" />
      <CheckMark x={449} y={91} />
      <text
        x="404"
        y="104"
        fill="var(--foreground)"
        fontSize="11"
        fontWeight="600"
      >
        Registry
      </text>
      <text
        x="404"
        y="120"
        fill="var(--muted-foreground)"
        fontSize="9"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        Signed push
      </text>

      {/* Bottom rule */}
      <text
        x="240"
        y="168"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="9.5"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        Any failed gate blocks image promotion before Registry
      </text>
    </g>
  );
}

function ContainersDiagram({
  reducedMotion,
  arrowPrimaryId,
  arrowHealthyId,
}: {
  reducedMotion: boolean;
  arrowPrimaryId: string;
  arrowHealthyId: string;
}) {
  const pathTransition = getPathTransition(reducedMotion);

  const layers = [
    { label: "App", sub: ".NET service", y: 56, active: true, step: "3" },
    { label: "Runtime", sub: "ASP.NET Core", y: 94, active: false, step: "2" },
    { label: "OS", sub: "Base Linux", y: 132, active: false, step: "1" },
  ] as const;

  return (
    <g>
      {/* Stacked layer slabs */}
      {layers.map((layer) => (
        <g key={layer.label}>
          <rect
            x="22"
            y={layer.y}
            width="156"
            height="30"
            rx="7"
            fill={layer.active ? "var(--accent)" : "var(--surface-elevated)"}
            stroke={layer.active ? "var(--primary)" : "var(--border-strong)"}
            strokeWidth={layer.active ? "1.6" : "1.25"}
          />
          <rect
            x="30"
            y={layer.y + 7}
            width="16"
            height="16"
            rx="4"
            fill={layer.active ? "var(--primary)" : "var(--muted)"}
          />
          <text
            x="38"
            y={layer.y + 18.5}
            textAnchor="middle"
            fill={layer.active ? "var(--primary-foreground)" : "var(--muted-foreground)"}
            fontSize="9"
            fontWeight="700"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            {layer.step}
          </text>
          <text
            x="54"
            y={layer.y + 18.5}
            fill={layer.active ? "var(--accent-foreground)" : "var(--foreground)"}
            fontSize="10.5"
            fontWeight="600"
          >
            {layer.label}
          </text>
          <text
            x="168"
            y={layer.y + 18.5}
            textAnchor="end"
            fill={layer.active ? "var(--accent-foreground)" : "var(--muted-foreground)"}
            fontSize="9"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            {layer.sub}
          </text>
        </g>
      ))}

      {/* Bracket from stacked slabs to CI Runner */}
      <path
        d="M 182 71 H 190 V 147 H 182"
        fill="none"
        stroke="var(--border-strong)"
        strokeWidth="1.25"
      />
      <motion.path
        d="M 190 109 H 206"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2"
        markerEnd={`url(#${arrowPrimaryId})`}
        initial={reducedMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={pathTransition}
      />

      {/* CI Runner node */}
      <rect
        x="210"
        y="83"
        width="74"
        height="52"
        rx="9"
        fill="var(--surface-elevated)"
        stroke="var(--primary)"
        strokeWidth="1.5"
      />
      <text
        x="247"
        y="105"
        textAnchor="middle"
        fill="var(--foreground)"
        fontSize="10.5"
        fontWeight="600"
      >
        CI Runner
      </text>
      <text
        x="247"
        y="121"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="9"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        Docker build
      </text>

      {/* Connector CI Runner -> Registry */}
      <motion.path
        d="M 284 109 H 299"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2"
        markerEnd={`url(#${arrowPrimaryId})`}
        initial={reducedMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={pathTransition}
      />

      {/* Registry node */}
      <rect
        x="303"
        y="83"
        width="72"
        height="52"
        rx="9"
        fill="var(--surface-elevated)"
        stroke="var(--border-strong)"
        strokeWidth="1.25"
      />
      <text
        x="339"
        y="105"
        textAnchor="middle"
        fill="var(--foreground)"
        fontSize="10.5"
        fontWeight="600"
      >
        Registry
      </text>
      <text
        x="339"
        y="121"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="9"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        TLS certs
      </text>

      {/* Connector Registry -> Compose */}
      <path
        d="M 375 109 H 390"
        fill="none"
        stroke="var(--healthy)"
        strokeWidth="1.8"
        markerEnd={`url(#${arrowHealthyId})`}
      />

      {/* Compose node */}
      <rect
        x="394"
        y="83"
        width="68"
        height="52"
        rx="9"
        fill="var(--surface-elevated)"
        stroke="var(--healthy)"
        strokeWidth="1.4"
      />
      <circle cx="449" cy="94" r="6" fill="var(--healthy-bg)" />
      <CheckMark x={449} y={94} />
      <text
        x="404"
        y="105"
        fill="var(--foreground)"
        fontSize="10.5"
        fontWeight="600"
      >
        Compose
      </text>
      <text
        x="404"
        y="121"
        fill="var(--healthy)"
        fontSize="9"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        Deployed
      </text>

      {/* Caption */}
      <text
        x="336"
        y="164"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="9.5"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        OS → Runtime → App layers shipped with Compose
      </text>
    </g>
  );
}

function MonitoringDiagram({ reducedMotion }: { reducedMotion: boolean }) {
  const pathTransition = getPathTransition(reducedMotion);
  const cursorX = 316;

  return (
    <g>
      {/* Upper lane: Prometheus CPU / Memory */}
      <rect
        x="20"
        y="42"
        width="440"
        height="64"
        rx="9"
        fill="var(--surface-elevated)"
        stroke="var(--border-strong)"
        strokeWidth="1.25"
      />
      <text
        x="32"
        y="57"
        fill="var(--foreground)"
        fontSize="10"
        fontWeight="600"
      >
        Prometheus · CPU / Memory
      </text>
      <text
        x="448"
        y="57"
        textAnchor="end"
        fill="var(--accent-foreground)"
        fontSize="9"
        fontWeight="600"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        host-03 · CPU 92%
      </text>

      {/* Subtle metric gridlines */}
      <line x1="32" y1="74" x2="448" y2="74" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3" />
      <line x1="32" y1="92" x2="448" y2="92" stroke="var(--border)" strokeWidth="1" />

      {/* Memory baseline curve */}
      <path
        d="M 32 90 C 95 89, 165 86, 235 84 C 280 83, 302 79, 316 78 C 340 77, 390 82, 448 83"
        fill="none"
        stroke="var(--muted-foreground)"
        strokeWidth="1.35"
        strokeDasharray="4 3"
      />

      {/* CPU spike curve */}
      <motion.path
        d="M 32 91 C 90 90, 150 88, 215 86 C 268 85, 294 82, 316 63 C 336 80, 365 86, 448 88"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2.2"
        strokeLinecap="round"
        initial={reducedMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={pathTransition}
      />

      {/* Lower lane: Loki log stream */}
      <rect
        x="20"
        y="116"
        width="440"
        height="54"
        rx="9"
        fill="var(--surface-elevated)"
        stroke="var(--border-strong)"
        strokeWidth="1.25"
      />
      <text
        x="32"
        y="131"
        fill="var(--foreground)"
        fontSize="10"
        fontWeight="600"
      >
        Loki · Service logs
      </text>
      <text
        x="448"
        y="131"
        textAnchor="end"
        fill="var(--healthy)"
        fontSize="9"
        fontWeight="600"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        aligned timeline
      </text>

      {/* Log ticks */}
      {[42, 64, 88, 118, 146, 178, 212, 248, 282, 354, 386, 420].map((tickX) => (
        <rect
          key={tickX}
          x={tickX}
          y="145"
          width="10"
          height="13"
          rx="2.5"
          fill="var(--muted)"
          stroke="var(--border-strong)"
          strokeWidth="0.9"
        />
      ))}

      {/* Correlated error log burst aligned at cursor */}
      <rect
        x={cursorX - 7}
        y="141"
        width="14"
        height="20"
        rx="3"
        fill="var(--accent)"
        stroke="var(--primary)"
        strokeWidth="1.4"
      />

      {/* Shared vertical terracotta time cursor */}
      <line
        x1={cursorX}
        y1="38"
        x2={cursorX}
        y2="174"
        stroke="var(--primary)"
        strokeWidth="1.75"
      />
      <circle
        cx={cursorX}
        cy="63"
        r="4"
        fill="var(--primary)"
        stroke="var(--surface-elevated)"
        strokeWidth="1.5"
      />
      <circle
        cx={cursorX}
        cy="151"
        r="4"
        fill="var(--primary)"
        stroke="var(--surface-elevated)"
        strokeWidth="1.5"
      />

      {/* Timestamp badge locked to cursor */}
      <rect
        x={cursorX - 42}
        y="175"
        width="84"
        height="19"
        rx="9.5"
        fill="var(--accent)"
        stroke="var(--primary)"
        strokeWidth="1.25"
      />
      <text
        x={cursorX}
        y="187.5"
        textAnchor="middle"
        fill="var(--accent-foreground)"
        fontSize="8.5"
        fontWeight="700"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        t = 14:22:08
      </text>
    </g>
  );
}

function SecurityDiagram({
  reducedMotion,
  arrowId,
  arrowPrimaryId,
  arrowHealthyId,
}: {
  reducedMotion: boolean;
  arrowId: string;
  arrowPrimaryId: string;
  arrowHealthyId: string;
}) {
  const pathTransition = getPathTransition(reducedMotion);

  return (
    <g>
      {/* Client */}
      <rect
        x="18"
        y="80"
        width="70"
        height="52"
        rx="9"
        fill="var(--surface-elevated)"
        stroke="var(--border-strong)"
        strokeWidth="1.25"
      />
      <text
        x="53"
        y="103"
        textAnchor="middle"
        fill="var(--foreground)"
        fontSize="11"
        fontWeight="600"
      >
        Client
      </text>
      <text
        x="53"
        y="119"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="9"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        Request
      </text>

      {/* Client -> FortiGate */}
      <line
        x1="88"
        y1="106"
        x2="108"
        y2="106"
        stroke="var(--border-strong)"
        strokeWidth="1.5"
        markerEnd={`url(#${arrowId})`}
      />

      {/* FortiGate / IPsec */}
      <rect
        x="112"
        y="74"
        width="100"
        height="64"
        rx="10"
        fill="var(--surface-elevated)"
        stroke="var(--border-strong)"
        strokeWidth="1.35"
      />
      <text
        x="162"
        y="101"
        textAnchor="middle"
        fill="var(--foreground)"
        fontSize="11"
        fontWeight="600"
      >
        FortiGate
      </text>
      <text
        x="162"
        y="118"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="9"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        IPsec · Policy
      </text>

      {/* Terracotta :443 pass path */}
      <motion.path
        d="M 212 94 C 242 94, 248 72, 288 72"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2.2"
        markerEnd={`url(#${arrowPrimaryId})`}
        initial={reducedMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={pathTransition}
      />

      {/* :443 pass badge */}
      <rect
        x="227"
        y="50"
        width="48"
        height="19"
        rx="9.5"
        fill="var(--accent)"
        stroke="var(--primary)"
        strokeWidth="1.25"
      />
      <text
        x="251"
        y="62.5"
        textAnchor="middle"
        fill="var(--accent-foreground)"
        fontSize="8.5"
        fontWeight="700"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        :443 ✓
      </text>

      {/* Nginx TLS node */}
      <rect
        x="292"
        y="46"
        width="76"
        height="52"
        rx="9"
        fill="var(--surface-elevated)"
        stroke="var(--primary)"
        strokeWidth="1.5"
      />
      <text
        x="330"
        y="69"
        textAnchor="middle"
        fill="var(--foreground)"
        fontSize="10.5"
        fontWeight="600"
      >
        Nginx TLS
      </text>
      <text
        x="330"
        y="85"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="9"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        Reverse proxy
      </text>

      {/* Nginx TLS -> Service */}
      <line
        x1="368"
        y1="72"
        x2="389"
        y2="72"
        stroke="var(--healthy)"
        strokeWidth="1.8"
        markerEnd={`url(#${arrowHealthyId})`}
      />

      {/* Service node */}
      <rect
        x="393"
        y="46"
        width="69"
        height="52"
        rx="9"
        fill="var(--surface-elevated)"
        stroke="var(--healthy)"
        strokeWidth="1.4"
      />
      <circle cx="449" cy="57" r="6" fill="var(--healthy-bg)" />
      <CheckMark x={449} y={57} />
      <text
        x="403"
        y="69"
        fill="var(--foreground)"
        fontSize="10.5"
        fontWeight="600"
      >
        Service
      </text>
      <text
        x="403"
        y="85"
        fill="var(--healthy)"
        fontSize="9"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        Allowed
      </text>

      {/* Blocked unused port path */}
      <path
        d="M 212 118 C 242 118, 248 142, 288 142"
        fill="none"
        stroke="var(--border-strong)"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />

      {/* Blocked port node with X marker */}
      <rect
        x="292"
        y="122"
        width="170"
        height="40"
        rx="9"
        fill="var(--surface-elevated)"
        stroke="var(--destructive)"
        strokeOpacity="0.65"
        strokeWidth="1.25"
      />
      <circle
        cx="312"
        cy="142"
        r="8.5"
        fill="var(--destructive)"
        fillOpacity="0.14"
      />
      <path
        d="M 308.5 138.5 L 315.5 145.5 M 315.5 138.5 L 308.5 145.5"
        stroke="var(--destructive)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <text
        x="328"
        y="139"
        fill="var(--foreground)"
        fontSize="10"
        fontWeight="600"
      >
        Unused port blocked
      </text>
      <text
        x="328"
        y="153"
        fill="var(--muted-foreground)"
        fontSize="8.5"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        DROP · Forwarded to Wazuh
      </text>
    </g>
  );
}

function AutomationDiagram({
  reducedMotion,
  arrowId,
  arrowPrimaryId,
  arrowHealthyId,
}: {
  reducedMotion: boolean;
  arrowId: string;
  arrowPrimaryId: string;
  arrowHealthyId: string;
}) {
  const pathTransition = getPathTransition(reducedMotion);

  return (
    <g>
      {/* Clock trigger node */}
      <rect
        x="18"
        y="78"
        width="88"
        height="58"
        rx="10"
        fill="var(--accent)"
        stroke="var(--primary)"
        strokeWidth="1.5"
      />
      {/* Clock glyph */}
      <circle
        cx="36"
        cy="98"
        r="7.5"
        fill="var(--surface-elevated)"
        stroke="var(--primary)"
        strokeWidth="1.4"
      />
      <path
        d="M 36 94 V 98.5 L 39 100.5"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="50"
        y="101.5"
        fill="var(--accent-foreground)"
        fontSize="11"
        fontWeight="700"
      >
        cron
      </text>
      <text
        x="62"
        y="121"
        textAnchor="middle"
        fill="var(--accent-foreground)"
        fontSize="9"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        02:00 UTC
      </text>

      {/* Trigger arrow */}
      <motion.path
        d="M 106 107 H 134"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2.1"
        markerEnd={`url(#${arrowPrimaryId})`}
        initial={reducedMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={pathTransition}
      />

      {/* Cycle loop container */}
      <rect
        x="138"
        y="44"
        width="186"
        height="126"
        rx="14"
        fill="var(--background)"
        fillOpacity="0.45"
        stroke="var(--border-strong)"
        strokeWidth="1.25"
        strokeDasharray="4 4"
      />

      {/* Terraform node (top of cycle) */}
      <rect
        x="182"
        y="54"
        width="98"
        height="34"
        rx="8"
        fill="var(--surface-elevated)"
        stroke="var(--primary)"
        strokeWidth="1.4"
      />
      <text
        x="231"
        y="70"
        textAnchor="middle"
        fill="var(--foreground)"
        fontSize="10.5"
        fontWeight="600"
      >
        Terraform
      </text>
      <text
        x="231"
        y="82"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="8.5"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        Provision
      </text>

      {/* Bash node (bottom-left of cycle) */}
      <rect
        x="148"
        y="126"
        width="76"
        height="34"
        rx="8"
        fill="var(--surface-elevated)"
        stroke="var(--border-strong)"
        strokeWidth="1.25"
      />
      <text
        x="186"
        y="142"
        textAnchor="middle"
        fill="var(--foreground)"
        fontSize="10.5"
        fontWeight="600"
      >
        Bash
      </text>
      <text
        x="186"
        y="154"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="8.5"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        Maintain
      </text>

      {/* Ansible node (bottom-right of cycle) */}
      <rect
        x="238"
        y="126"
        width="76"
        height="34"
        rx="8"
        fill="var(--surface-elevated)"
        stroke="var(--border-strong)"
        strokeWidth="1.25"
      />
      <text
        x="276"
        y="142"
        textAnchor="middle"
        fill="var(--foreground)"
        fontSize="10.5"
        fontWeight="600"
      >
        Ansible
      </text>
      <text
        x="276"
        y="154"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="8.5"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        Configure
      </text>

      {/* Cycle loop arrows: Terraform -> Ansible -> Bash -> Terraform */}
      <path
        d="M 280 76 Q 294 98 283 122"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="1.6"
        markerEnd={`url(#${arrowPrimaryId})`}
      />
      <path
        d="M 238 143 H 228"
        fill="none"
        stroke="var(--border-strong)"
        strokeWidth="1.5"
        markerEnd={`url(#${arrowId})`}
      />
      <path
        d="M 178 126 Q 168 98 180 76"
        fill="none"
        stroke="var(--border-strong)"
        strokeWidth="1.5"
        markerEnd={`url(#${arrowId})`}
      />
      <text
        x="231"
        y="110"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="8.5"
        letterSpacing="0.06em"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        CYCLE
      </text>

      {/* Cycle -> Verified Host state */}
      <path
        d="M 324 107 H 352"
        fill="none"
        stroke="var(--healthy)"
        strokeWidth="2"
        markerEnd={`url(#${arrowHealthyId})`}
      />

      {/* Verified Idempotent Host State node */}
      <rect
        x="356"
        y="74"
        width="106"
        height="66"
        rx="10"
        fill="var(--surface-elevated)"
        stroke="var(--healthy)"
        strokeWidth="1.5"
      />
      <rect
        x="366"
        y="83"
        width="86"
        height="17"
        rx="8.5"
        fill="var(--healthy-bg)"
      />
      <CheckMark x={376} y={91.5} />
      <text
        x="414"
        y="94.5"
        textAnchor="middle"
        fill="var(--healthy)"
        fontSize="8"
        fontWeight="700"
        letterSpacing="0.04em"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        IDEMPOTENT
      </text>
      <text
        x="409"
        y="116"
        textAnchor="middle"
        fill="var(--foreground)"
        fontSize="11"
        fontWeight="600"
      >
        Host state
      </text>
      <text
        x="409"
        y="131"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="9"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        0 drift · verified
      </text>

      <text
        x="240"
        y="188"
        textAnchor="middle"
        fill="var(--muted-foreground)"
        fontSize="9.5"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        Repeatable runs converge to the same host state
      </text>
    </g>
  );
}

export function ToolkitIllustration({
  taskId,
  reducedMotion,
}: ToolkitIllustrationProps) {
  const uid = useId();
  const gridId = `tk-grid-${uid}`;
  const arrowId = `tk-arrow-${uid}`;
  const arrowPrimaryId = `tk-arrow-primary-${uid}`;
  const arrowHealthyId = `tk-arrow-healthy-${uid}`;
  const meta = DIAGRAM_META[taskId];

  return (
    <div
      aria-hidden="true"
      className="relative aspect-[21/9] min-h-[156px] w-full overflow-hidden rounded-xl border border-border bg-surface-subtle [--healthy:#166534] [--healthy-bg:rgba(22,101,52,0.10)] dark:[--healthy:#4ade80] dark:[--healthy-bg:rgba(74,222,128,0.14)]"
    >
      <motion.div
        key={taskId}
        initial={reducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={getIllustrationTransition(reducedMotion)}
        className="h-full w-full"
      >
        <svg
          viewBox="0 0 480 205"
          className="block h-full w-full select-none"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <pattern
              id={gridId}
              width="18"
              height="18"
              patternUnits="userSpaceOnUse"
            >
              <circle
                cx="9"
                cy="9"
                r="0.85"
                fill="var(--border-strong)"
                fillOpacity="0.45"
              />
            </pattern>
            <marker
              id={arrowId}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path
                d="M 1 1.5 L 8.5 5 L 1 8.5 z"
                fill="var(--border-strong)"
              />
            </marker>
            <marker
              id={arrowPrimaryId}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="var(--primary)" />
            </marker>
            <marker
              id={arrowHealthyId}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="var(--healthy)" />
            </marker>
          </defs>

          {/* 18x18 blueprint dot grid */}
          <rect width="480" height="205" fill={`url(#${gridId})`} />

          {/* Unified header bar */}
          <text
            x="18"
            y="23"
            fill="var(--muted-foreground)"
            fontSize="9"
            fontWeight="700"
            letterSpacing="0.08em"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            {meta.title}
          </text>
          <text
            x="462"
            y="23"
            textAnchor="end"
            fill="var(--muted-foreground)"
            fontSize="9"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            Illustrative example
          </text>

          {taskId === "cloud" ? (
            <CloudDiagram
              reducedMotion={reducedMotion}
              arrowPrimaryId={arrowPrimaryId}
              arrowHealthyId={arrowHealthyId}
            />
          ) : null}
          {taskId === "cicd" ? (
            <CicdDiagram
              reducedMotion={reducedMotion}
              arrowId={arrowId}
              arrowPrimaryId={arrowPrimaryId}
            />
          ) : null}
          {taskId === "containers" ? (
            <ContainersDiagram
              reducedMotion={reducedMotion}
              arrowPrimaryId={arrowPrimaryId}
              arrowHealthyId={arrowHealthyId}
            />
          ) : null}
          {taskId === "monitoring" ? (
            <MonitoringDiagram reducedMotion={reducedMotion} />
          ) : null}
          {taskId === "security" ? (
            <SecurityDiagram
              reducedMotion={reducedMotion}
              arrowId={arrowId}
              arrowPrimaryId={arrowPrimaryId}
              arrowHealthyId={arrowHealthyId}
            />
          ) : null}
          {taskId === "automation" ? (
            <AutomationDiagram
              reducedMotion={reducedMotion}
              arrowId={arrowId}
              arrowPrimaryId={arrowPrimaryId}
              arrowHealthyId={arrowHealthyId}
            />
          ) : null}
        </svg>
      </motion.div>
    </div>
  );
}
