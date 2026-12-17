export type Point = readonly [number, number];
export type PipelineStageId = "scan" | "deploy" | "trace";

// ============================================================================
// Scan stage
// ============================================================================

export type ScanGateId = "tests" | "sonarqube" | "trivy" | "gitleaks";
export type ScanGateStatus = "queued" | "passed" | "blocked" | "halted";
export type ScanStageStatus = "scanning" | "verified" | "blocked";

export interface ScanGateDefinition {
  readonly id: ScanGateId;
  readonly label: string;
  readonly threshold: number;
}

export interface ScanGateSnapshot {
  readonly id: ScanGateId;
  readonly label: string;
  readonly status: ScanGateStatus;
  readonly statusText: string;
}

export interface ScanSnapshot {
  readonly effectivePhase: number;
  readonly progressRatio: number;
  readonly status: ScanStageStatus;
  readonly statusLabel: string;
  readonly isBlocked: boolean;
  readonly allVerified: boolean;
  readonly showCveBanner: boolean;
  readonly gates: readonly ScanGateSnapshot[];
}

export const PIPELINE_GATES: readonly ScanGateDefinition[] = [
  { id: "tests", label: "Tests", threshold: 0.16 },
  { id: "sonarqube", label: "SonarQube", threshold: 0.36 },
  { id: "trivy", label: "Trivy", threshold: 0.58 },
  { id: "gitleaks", label: "Gitleaks", threshold: 0.78 },
] as const;

export const SCAN_CONSTANTS = {
  CYCLE_MS: 4600,
  TRIVY_STOP_PHASE: 0.58,
  RESTING_PHASE: 0.92,
  VERIFY_THRESHOLD: 0.86,
  PROGRESS_END: 0.88,
} as const;

const TRIVY_BLOCK_THRESHOLD = 0.56;

export function pointsToSvgPath(points: readonly Point[]): string {
  return points
    .map(([x, y], idx) => `${idx === 0 ? "M" : "L"}${String(x)} ${String(y)}`)
    .join(" ");
}

export function getPointAlongPolyline(
  points: readonly Point[],
  t: number
): { readonly x: number; readonly y: number } {
  const clamped = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0;
  const first = points[0] ?? [0, 0];
  if (points.length < 2) {
    return { x: first[0], y: first[1] };
  }

  let totalLength = 0;
  const segmentLengths: number[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i] ?? first;
    const b = points[i + 1] ?? first;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segmentLengths.push(len);
    totalLength += len;
  }

  if (totalLength === 0) {
    return { x: first[0], y: first[1] };
  }

  let target = clamped * totalLength;
  for (let i = 0; i < segmentLengths.length; i += 1) {
    const segLen = segmentLengths[i] ?? 0;
    const a = points[i] ?? first;
    const b = points[i + 1] ?? first;
    if (target <= segLen || i === segmentLengths.length - 1) {
      const ratio = segLen > 0 ? target / segLen : 0;
      return {
        x: a[0] + (b[0] - a[0]) * ratio,
        y: a[1] + (b[1] - a[1]) * ratio,
      };
    }
    target -= segLen;
  }

  const last = points[points.length - 1] ?? first;
  return { x: last[0], y: last[1] };
}

export function deriveScanSnapshot(
  phase: number,
  cveSimulated: boolean
): ScanSnapshot {
  const clampedPhase = Number.isFinite(phase)
    ? Math.max(0, Math.min(1, phase))
    : 0;
  const effectivePhase = cveSimulated
    ? Math.min(clampedPhase, SCAN_CONSTANTS.TRIVY_STOP_PHASE)
    : clampedPhase;
  const progressRatio = Math.min(
    1,
    effectivePhase / SCAN_CONSTANTS.PROGRESS_END
  );

  const isBlocked = cveSimulated && effectivePhase >= TRIVY_BLOCK_THRESHOLD;
  const allVerified =
    !cveSimulated && effectivePhase >= SCAN_CONSTANTS.VERIFY_THRESHOLD;
  const showCveBanner = isBlocked;

  const status: ScanStageStatus = isBlocked
    ? "blocked"
    : allVerified
      ? "verified"
      : "scanning";

  const statusLabel = isBlocked
    ? "Blocked at Trivy"
    : allVerified
      ? "Image verified"
      : "Scanning push";

  const gates: ScanGateSnapshot[] = PIPELINE_GATES.map((gate) => {
    if (gate.id === "trivy") {
      if (isBlocked) {
        return {
          id: gate.id,
          label: gate.label,
          status: "blocked",
          statusText: "CVE flagged",
        };
      }
      if (!cveSimulated && effectivePhase >= gate.threshold) {
        return {
          id: gate.id,
          label: gate.label,
          status: "passed",
          statusText: "passed",
        };
      }
      return {
        id: gate.id,
        label: gate.label,
        status: "queued",
        statusText: "queued",
      };
    }

    if (gate.id === "gitleaks") {
      if (isBlocked) {
        return {
          id: gate.id,
          label: gate.label,
          status: "halted",
          statusText: "halted",
        };
      }
      if (!cveSimulated && effectivePhase >= gate.threshold) {
        return {
          id: gate.id,
          label: gate.label,
          status: "passed",
          statusText: "passed",
        };
      }
      return {
        id: gate.id,
        label: gate.label,
        status: "queued",
        statusText: "queued",
      };
    }

    const passed = effectivePhase >= gate.threshold;
    return {
      id: gate.id,
      label: gate.label,
      status: passed ? "passed" : "queued",
      statusText: passed ? "passed" : "queued",
    };
  });

  return {
    effectivePhase,
    progressRatio,
    status,
    statusLabel,
    isBlocked,
    allVerified,
    showCveBanner,
    gates,
  };
}

// ============================================================================
// Deploy stage
// ============================================================================

export type DeployHostId =
  | "VPS-01"
  | "VPS-02"
  | "VPS-03"
  | "VPS-04"
  | "VPS-05"
  | "VPS-06"
  | "VPS-07";

export type DeployHostStatus = "live" | "syncing";

export interface DeployHost {
  readonly id: DeployHostId;
  readonly workload: string;
}

export interface DeployHostSnapshot {
  readonly id: DeployHostId;
  readonly workload: string;
  readonly isSelected: boolean;
  readonly isRolling: boolean;
  readonly status: DeployHostStatus;
  readonly statusLabel: "live" | "sync";
}

export interface DeploySnapshot {
  readonly activeRollingHostId: DeployHostId | null;
  readonly selectedHost: DeployHost;
  readonly selectedHostStatus: DeployHostStatus;
  readonly hosts: readonly DeployHostSnapshot[];
  readonly statusReadout: string;
}

const DEFAULT_DEPLOY_HOST: DeployHost = {
  id: "VPS-03",
  workload: ".NET microservices",
};

export const DEPLOY_HOSTS: readonly DeployHost[] = [
  { id: "VPS-01", workload: "Core API microservices" },
  { id: "VPS-02", workload: "Gateway & auth services" },
  DEFAULT_DEPLOY_HOST,
  { id: "VPS-04", workload: "Queue & worker services" },
  { id: "VPS-05", workload: "Reporting microservices" },
  { id: "VPS-06", workload: "Webhook & job services" },
  { id: "VPS-07", workload: "Edge & metrics services" },
] as const;

export const DEFAULT_SELECTED_HOST_ID: DeployHostId = "VPS-03";
export const DEPLOY_CYCLE_MS = 5950;

export function deriveDeploySnapshot(
  rollingIndex: number,
  selectedHostId: DeployHostId,
  isPlaying: boolean
): DeploySnapshot {
  const hostCount = DEPLOY_HOSTS.length;
  const safeIndex = Number.isFinite(rollingIndex) ? Math.floor(rollingIndex) : 0;
  const normalizedIndex = ((safeIndex % hostCount) + hostCount) % hostCount;
  const rollingHost = DEPLOY_HOSTS[normalizedIndex];
  const activeRollingHostId: DeployHostId | null =
    isPlaying && rollingHost !== undefined ? rollingHost.id : null;

  const selectedHost =
    DEPLOY_HOSTS.find((host) => host.id === selectedHostId) ??
    DEFAULT_DEPLOY_HOST;

  const selectedHostStatus: DeployHostStatus =
    activeRollingHostId === selectedHost.id ? "syncing" : "live";

  const hosts: DeployHostSnapshot[] = DEPLOY_HOSTS.map((host) => {
    const isRolling = activeRollingHostId === host.id;
    const status: DeployHostStatus = isRolling ? "syncing" : "live";
    return {
      id: host.id,
      workload: host.workload,
      isSelected: host.id === selectedHost.id,
      isRolling,
      status,
      statusLabel: isRolling ? "sync" : "live",
    };
  });

  const statusReadout = `Simulated rollout · ${selectedHost.id} (${selectedHostStatus}) · ${selectedHost.workload} · Docker Compose · TLS + firewall`;

  return {
    activeRollingHostId,
    selectedHost,
    selectedHostStatus,
    hosts,
    statusReadout,
  };
}

// ============================================================================
// Trace stage
// ============================================================================

export type TraceWindowId = "normal" | "spike" | "recovered";
export type TraceLogLevel = "ok" | "warn" | "recovered";

export interface LokiLogRow {
  readonly windowId: TraceWindowId;
  readonly timestamp: string;
  readonly service: string;
  readonly message: string;
  readonly level: TraceLogLevel;
  readonly minInclusive: number;
  readonly maxExclusive: number;
}

export interface TraceMoment {
  readonly windowId: TraceWindowId;
  readonly label: string;
  readonly position: number;
}

export interface TraceLogSnapshot extends LokiLogRow {
  readonly isActive: boolean;
}

export interface TraceMomentSnapshot extends TraceMoment {
  readonly isActive: boolean;
}

export interface TraceSnapshot {
  readonly playhead: number;
  readonly roundedPlayhead: number;
  readonly windowId: TraceWindowId;
  readonly windowLabel: string;
  readonly cpuPct: number;
  readonly memPct: number;
  readonly logs: readonly TraceLogSnapshot[];
  readonly moments: readonly TraceMomentSnapshot[];
}

export const LOKI_LOGS: readonly LokiLogRow[] = [
  {
    windowId: "normal",
    timestamp: "09:40",
    service: "api-gateway",
    message: "200 OK · 14ms p95",
    level: "ok",
    minInclusive: 0,
    maxExclusive: 36,
  },
  {
    windowId: "spike",
    timestamp: "09:41",
    service: "worker-svc",
    message: "timeout waiting on db pool",
    level: "warn",
    minInclusive: 36,
    maxExclusive: 71,
  },
  {
    windowId: "recovered",
    timestamp: "09:42",
    service: "worker-svc",
    message: "recovered after pool reset",
    level: "recovered",
    minInclusive: 71,
    maxExclusive: 101,
  },
] as const;

export const TRACE_MOMENTS: readonly TraceMoment[] = [
  { windowId: "normal", label: "09:40 Normal", position: 18 },
  { windowId: "spike", label: "09:41 Spike", position: 52 },
  { windowId: "recovered", label: "09:42 Recovered", position: 86 },
] as const;

export const CPU_SERIES: readonly Point[] = [
  [0, 22],
  [18, 24],
  [34, 29],
  [44, 58],
  [52, 91],
  [60, 74],
  [70, 36],
  [86, 27],
  [100, 25],
] as const;

export const MEM_SERIES: readonly Point[] = [
  [0, 41],
  [18, 42],
  [34, 44],
  [46, 57],
  [54, 68],
  [64, 61],
  [76, 48],
  [86, 45],
  [100, 44],
] as const;

export const TRACE_CYCLE_MS = 5400;

export function clampPlayhead(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, value));
}

export function sampleSeriesAt(series: readonly Point[], xPct: number): number {
  const clamped = clampPlayhead(xPct);
  for (let i = 0; i < series.length - 1; i += 1) {
    const a = series[i];
    const b = series[i + 1];
    if (a === undefined || b === undefined) continue;
    if (clamped >= a[0] && clamped <= b[0]) {
      const span = b[0] - a[0];
      const ratio = span > 0 ? (clamped - a[0]) / span : 0;
      return a[1] + (b[1] - a[1]) * ratio;
    }
  }
  const last = series[series.length - 1];
  return last !== undefined ? last[1] : 0;
}

export function seriesToSvgPoints(
  series: readonly Point[],
  width: number,
  height: number,
  topPad: number,
  bottomPad: number
): string {
  const usableHeight = height - topPad - bottomPad;
  return series
    .map(([xPct, valPct]) => {
      const x = (xPct / 100) * width;
      const y = height - bottomPad - (valPct / 100) * usableHeight;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function deriveTraceSnapshot(playhead: number): TraceSnapshot {
  const clamped = clampPlayhead(playhead);
  const roundedPlayhead = Math.round(clamped);

  const activeLog =
    LOKI_LOGS.find(
      (row) => clamped >= row.minInclusive && clamped < row.maxExclusive
    ) ?? LOKI_LOGS[0];

  const windowId: TraceWindowId = activeLog?.windowId ?? "normal";
  const activeMoment = TRACE_MOMENTS.find(
    (moment) => moment.windowId === windowId
  );
  const windowLabel = activeMoment?.label ?? "09:40 Normal";

  const cpuPct = Math.round(sampleSeriesAt(CPU_SERIES, clamped));
  const memPct = Math.round(sampleSeriesAt(MEM_SERIES, clamped));

  const logs: TraceLogSnapshot[] = LOKI_LOGS.map((row) => ({
    ...row,
    isActive: row.windowId === windowId,
  }));

  const moments: TraceMomentSnapshot[] = TRACE_MOMENTS.map((moment) => ({
    ...moment,
    isActive: moment.windowId === windowId,
  }));

  return {
    playhead: clamped,
    roundedPlayhead,
    windowId,
    windowLabel,
    cpuPct,
    memPct,
    logs,
    moments,
  };
}
