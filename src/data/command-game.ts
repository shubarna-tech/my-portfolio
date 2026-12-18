export type MetricSeverity = "ok" | "warn" | "critical";

export interface LiveMetricSpec {
  readonly id: string;
  readonly label: string;
  readonly unit: string;
  readonly brokenRange: readonly [number, number];
  readonly healthyRange: readonly [number, number];
  readonly brokenSeverity: MetricSeverity;
  readonly max: number;
  readonly pattern: "spike" | "sawtooth" | "pegged" | "normal";
}

export interface ShellCommandAction {
  readonly id: string;
  readonly label: string;
  readonly command: string;
  readonly kind: "inspect" | "fix";
  readonly patterns: readonly RegExp[];
  readonly output: readonly string[];
  readonly clue?: string;
  readonly isSolution?: boolean;
  readonly wrongFixReason?: string;
}

export interface LiveLogLine {
  readonly time: string;
  readonly service: string;
  readonly level: "info" | "warn" | "error";
  readonly message: string;
}

export interface ServiceNodeSpec {
  readonly name: string;
  readonly role: string;
  readonly brokenStatus: "UP" | "DEGRADED" | "DOWN";
  readonly brokenDetail: string;
  readonly healthyDetail: string;
}

export interface IncidentScenario {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly host: string;
  readonly alertSummary: string;
  readonly metricHint: string;
  readonly metrics: readonly [LiveMetricSpec, LiveMetricSpec, LiveMetricSpec];
  readonly brokenLogs: readonly LiveLogLine[];
  readonly healthyLogs: readonly LiveLogLine[];
  readonly services: readonly ServiceNodeSpec[];
  readonly commands: readonly ShellCommandAction[];
  readonly resolutionSummary: string;
}

export const INCIDENT_SCENARIOS: readonly [
  IncidentScenario,
  IncidentScenario,
  IncidentScenario,
] = [
  {
    id: "nginx-502-upstream",
    code: "INC-01",
    title: "502 Bad Gateway after release",
    host: "vps-03",
    alertSummary:
      "Grafana alert firing: HTTP 5xx rate spiked right after a .NET container deploy while host CPU stayed low.",
    metricHint:
      "High 5xx with low CPU usually means the app isn't accepting connections — inspect containers and listening ports.",
    metrics: [
      {
        id: "5xx",
        label: "HTTP 5xx rate",
        unit: "%",
        brokenRange: [58, 76],
        healthyRange: [0, 1],
        brokenSeverity: "critical",
        max: 100,
        pattern: "spike",
      },
      {
        id: "latency",
        label: "p95 latency",
        unit: "ms",
        brokenRange: [1100, 1480],
        healthyRange: [22, 38],
        brokenSeverity: "warn",
        max: 1600,
        pattern: "spike",
      },
      {
        id: "cpu",
        label: "Host CPU",
        unit: "%",
        brokenRange: [18, 25],
        healthyRange: [24, 34],
        brokenSeverity: "ok",
        max: 100,
        pattern: "normal",
      },
    ],
    brokenLogs: [
      { time: "09:41:01", service: "nginx-proxy", level: "error", message: "connect() failed (111: Connection refused) while connecting to upstream :8080" },
      { time: "09:41:02", service: "payment-api", level: "error", message: "Failed to bind 0.0.0.0:8080: invalid TLS_CERT_PATH" },
      { time: "09:41:03", service: "nginx-proxy", level: "warn", message: "HTTP 502 Bad Gateway returned to client (POST /v1/settle)" },
    ],
    healthyLogs: [
      { time: "09:41:18", service: "payment-api", level: "info", message: "Listening on http://0.0.0.0:8080 (TLS verified)" },
      { time: "09:41:19", service: "nginx-proxy", level: "info", message: "Upstream :8080 healthy — 200 OK (26ms)" },
    ],
    services: [
      { name: "nginx-proxy", role: "Reverse proxy · :443", brokenStatus: "DEGRADED", brokenDetail: "Returning 502 — upstream refused", healthyDetail: "Proxying TLS traffic (200 OK)" },
      { name: "payment-api", role: ".NET service · :8080", brokenStatus: "DOWN", brokenDetail: "Exited (1) — stale compose env", healthyDetail: "Running · healthcheck passing" },
      { name: "postgres", role: "Primary DB · :5432", brokenStatus: "UP", brokenDetail: "Accepting connections", healthyDetail: "Accepting connections" },
    ],
    commands: [
      {
        id: "docker-ps",
        label: "docker ps -a",
        command: "docker ps -a",
        kind: "inspect",
        patterns: [/^docker\s+ps(\s+(-a|--all))?$/, /^docker\s+container\s+ls(\s+(-a|--all))?$/],
        output: [
          "NAMES          STATUS                     PORTS",
          "nginx-proxy    Up 14 days                 0.0.0.0:443->443/tcp",
          "payment-api    Exited (1) 18 seconds ago",
        ],
        clue: "payment-api exited with code 1; nginx-proxy is still up.",
      },
      {
        id: "docker-logs",
        label: "docker logs --tail 20 payment-api",
        command: "docker logs --tail 20 payment-api",
        kind: "inspect",
        patterns: [
          /^docker\s+logs\b.*payment-api/,
          /^docker\s+logs\s+payment-api/,
        ],
        output: [
          "09:41:02 ERR  Failed to bind 0.0.0.0:8080: invalid TLS_CERT_PATH",
          "09:41:02 FTL  Container exiting (code 1) — compose env outdated",
        ],
        clue: "payment-api crashed on startup because compose env wasn't recreated.",
      },
      {
        id: "ss-ports",
        label: "ss -tulpn",
        command: "ss -tulpn",
        kind: "inspect",
        patterns: [
          /^(sudo\s+)?ss\s+-(?=.*[tl])(?=.*n)[tulnpa]+$/,
          /^(sudo\s+)?netstat\b/,
        ],
        output: [
          "tcp  LISTEN  0  511  0.0.0.0:443  users:((\"nginx\",pid=982))",
          "# nothing listening on :8080",
        ],
        clue: "Port 8080 has no listener — upstream app is down.",
      },
      {
        id: "fix-compose",
        label: "docker compose up -d --force-recreate",
        command: "docker compose up -d --force-recreate",
        kind: "fix",
        patterns: [
          /^docker[\s-]compose\s+up\s+.*-d/,
          /^docker[\s-]compose\s+restart(\s+payment-api)?$/,
          /^docker\s+start\s+payment-api$/,
        ],
        output: [
          "[+] Recreating payment-api ... done",
          "09:41:18 INF  Listening on http://0.0.0.0:8080 (TLS verified)",
          "Healthcheck: 200 OK — 5xx rate dropping",
        ],
        isSolution: true,
      },
      {
        id: "wrong-nginx-reload",
        label: "systemctl reload nginx",
        command: "systemctl reload nginx",
        kind: "fix",
        patterns: [/^(sudo\s+)?systemctl\s+(reload|restart)\s+nginx$/, /^(sudo\s+)?nginx\s+-s\s+reload$/],
        output: [
          "nginx reloaded — upstream :8080 still refuses connections.",
        ],
        wrongFixReason:
          "Nginx was already healthy. The 502s come from payment-api being down, not Nginx.",
      },
    ],
    resolutionSummary:
      "Recreating the Compose service brought payment-api back on :8080 and cleared the 502 spike.",
  },
  {
    id: "disk-full-promtail",
    code: "INC-02",
    title: "Disk at 99% & log pipeline stalled",
    host: "vps-04",
    alertSummary:
      "Grafana shows root disk pegged at 99%, I/O wait surging, and Loki log ingestion flatlined.",
    metricHint:
      "When disk usage is pegged near 100% and logs stop arriving, check filesystem usage and Docker build cache.",
    metrics: [
      {
        id: "disk",
        label: "Root disk used",
        unit: "%",
        brokenRange: [98, 99],
        healthyRange: [41, 44],
        brokenSeverity: "critical",
        max: 100,
        pattern: "pegged",
      },
      {
        id: "iowait",
        label: "Disk I/O wait",
        unit: "%",
        brokenRange: [62, 82],
        healthyRange: [3, 7],
        brokenSeverity: "warn",
        max: 100,
        pattern: "spike",
      },
      {
        id: "logs",
        label: "Loki logs/sec",
        unit: "/s",
        brokenRange: [0, 1],
        healthyRange: [48, 64],
        brokenSeverity: "critical",
        max: 80,
        pattern: "pegged",
      },
    ],
    brokenLogs: [
      { time: "14:12:04", service: "promtail", level: "error", message: "write /tmp/positions.yaml: no space left on device" },
      { time: "14:12:06", service: "dockerd", level: "warn", message: "container log driver dropped 42 lines (ENOSPC on /var/lib/docker)" },
      { time: "14:12:09", service: "systemd", level: "error", message: "promtail.service entered failed state" },
    ],
    healthyLogs: [
      { time: "14:12:31", service: "dockerd", level: "info", message: "Reclaimed 43.2GB from unused images and build cache" },
      { time: "14:12:33", service: "promtail", level: "info", message: "Shipping 54 log lines/sec to Loki" },
    ],
    services: [
      { name: "/dev/vda1", role: "Root filesystem · 80G", brokenStatus: "DOWN", brokenDetail: "99% full (420M free)", healthyDetail: "42% used (46G free)" },
      { name: "promtail", role: "Log shipper", brokenStatus: "DOWN", brokenDetail: "Crashed — ENOSPC", healthyDetail: "Streaming logs to Loki" },
      { name: "dockerd", role: "Container engine", brokenStatus: "DEGRADED", brokenDetail: "43.2GB reclaimable cache", healthyDetail: "Clean layers · normal I/O" },
    ],
    commands: [
      {
        id: "df-h",
        label: "df -h",
        command: "df -h",
        kind: "inspect",
        patterns: [/^df(\s+-[a-z]*h[a-z]*)?(\s+\S+)?$/],
        output: [
          "Filesystem   Size  Used  Avail  Use%  Mounted on",
          "/dev/vda1     80G   79G   420M   99%  /",
        ],
        clue: "Root partition /dev/vda1 is 99% full (only 420M free).",
      },
      {
        id: "docker-df",
        label: "docker system df",
        command: "docker system df",
        kind: "inspect",
        patterns: [/^docker\s+system\s+df(\s+-v)?$/],
        output: [
          "TYPE          TOTAL   ACTIVE   SIZE      RECLAIMABLE",
          "Images           29        4   31.2GB    26.8GB (85%)",
          "Build Cache      64        0   16.4GB    16.4GB (100%)",
        ],
        clue: "43.2GB of unused Docker images and CI build cache is reclaimable.",
      },
      {
        id: "journal-promtail",
        label: "journalctl -u promtail -n 10",
        command: "journalctl -u promtail -n 10",
        kind: "inspect",
        patterns: [/^(sudo\s+)?journalctl\b.*promtail/],
        output: [
          "promtail: write /tmp/positions.yaml: no space left on device",
        ],
        clue: "Promtail cannot write its positions file because disk is full.",
      },
      {
        id: "fix-prune",
        label: "docker system prune -af",
        command: "docker system prune -af",
        kind: "fix",
        patterns: [
          /^docker\s+(system|image|builder)\s+prune\b/,
        ],
        output: [
          "Deleted Images: 25 · Deleted Build Cache: 64",
          "Total reclaimed space: 43.2GB — /dev/vda1 now at 42%",
          "Promtail resumed shipping logs to Loki",
        ],
        isSolution: true,
      },
      {
        id: "wrong-restart-promtail",
        label: "systemctl restart promtail",
        command: "systemctl restart promtail",
        kind: "fix",
        patterns: [
          /^(sudo\s+)?systemctl\s+(restart|reload)\s+promtail$/,
          /^(sudo\s+)?service\s+promtail\s+(restart|reload)$/,
        ],
        output: [
          "promtail restarted, then immediately failed: no space left on device.",
        ],
        wrongFixReason:
          "Restarting Promtail doesn't free disk space. Reclaim the unused Docker cache first.",
      },
    ],
    resolutionSummary:
      "Pruning unused Docker images and build cache freed 43.2GB, dropping disk usage to 42% and restoring log ingestion.",
  },
  {
    id: "memory-sawtooth-oom",
    code: "INC-03",
    title: "Sawtooth memory & OOM restarts",
    host: "vps-05",
    alertSummary:
      "Grafana shows a sawtooth memory curve hitting 98% before dropping sharply, with container restarts climbing.",
    metricHint:
      "A sawtooth memory graph paired with rising restarts is classic OOMKill (exit 137). Inspect container stats and logs.",
    metrics: [
      {
        id: "mem",
        label: "Worker memory",
        unit: "%",
        brokenRange: [76, 99],
        healthyRange: [38, 46],
        brokenSeverity: "critical",
        max: 100,
        pattern: "sawtooth",
      },
      {
        id: "restarts",
        label: "Restarts / 10m",
        unit: "",
        brokenRange: [4, 7],
        healthyRange: [0, 0],
        brokenSeverity: "warn",
        max: 10,
        pattern: "spike",
      },
      {
        id: "queue",
        label: "Queue lag",
        unit: "msg",
        brokenRange: [320, 490],
        healthyRange: [2, 12],
        brokenSeverity: "warn",
        max: 550,
        pattern: "spike",
      },
    ],
    brokenLogs: [
      { time: "18:04:11", service: "kernel", level: "error", message: "Memory cgroup out of memory: Killed process 4812 (worker-svc)" },
      { time: "18:04:12", service: "dockerd", level: "warn", message: "Container worker-svc exited with code 137 (OOMKilled=true)" },
      { time: "18:04:15", service: "rabbitmq", level: "warn", message: "Unacked queue depth climbed to 438 messages" },
    ],
    healthyLogs: [
      { time: "18:04:42", service: "dockerd", level: "info", message: "worker-svc memory limit updated to 1GiB" },
      { time: "18:04:45", service: "worker-svc", level: "info", message: "Steady at 42% RAM — queue draining (4 msg lag)" },
    ],
    services: [
      { name: "worker-svc", role: "Queue consumer", brokenStatus: "DOWN", brokenDetail: "OOMKilled (Exit 137) · 256MiB cap", healthyDetail: "Running · 1GiB cap · 42% RAM" },
      { name: "rabbitmq", role: "Message broker", brokenStatus: "DEGRADED", brokenDetail: "Backlog rising (400+ msgs)", healthyDetail: "Queue drained (<10 msgs)" },
      { name: "vps-05", role: "Linux host · 8GiB RAM", brokenStatus: "UP", brokenDetail: "4.8GiB host RAM free", healthyDetail: "4.4GiB host RAM free" },
    ],
    commands: [
      {
        id: "docker-stats",
        label: "docker stats --no-stream",
        command: "docker stats --no-stream",
        kind: "inspect",
        patterns: [/^docker\s+stats\b/],
        output: [
          "NAME           CPU %   MEM USAGE / LIMIT   MEM %",
          "worker-svc     29.4%   249MiB / 256MiB     97.3%",
        ],
        clue: "worker-svc is capped at 256MiB and running at 97.3% memory.",
      },
      {
        id: "docker-inspect-oom",
        label: "docker inspect worker-svc --format '{{.State.OOMKilled}}'",
        command: "docker inspect worker-svc --format '{{.State.OOMKilled}}'",
        kind: "inspect",
        patterns: [/^docker\s+inspect\b.*worker-svc/, /^dmesg\b.*oom/i],
        output: [
          "OOMKilled: true · ExitCode: 137 · MemoryLimit: 256MiB",
        ],
        clue: "Kernel OOM killer terminated worker-svc (Exit 137) due to a 256MiB cap.",
      },
      {
        id: "free-h",
        label: "free -h",
        command: "free -h",
        kind: "inspect",
        patterns: [/^free(\s+-[a-z]*h[a-z]*)?$/],
        output: [
          "Mem:  total 8.0Gi · used 2.9Gi · available 4.8Gi",
        ],
        clue: "Host has 4.8Gi free — the container limit (256MiB) is too tight.",
      },
      {
        id: "fix-memory-limit",
        label: "docker update --memory 1g worker-svc",
        command: "docker update --memory 1g worker-svc",
        kind: "fix",
        patterns: [
          /^docker\s+update\s+.*(-m|--memory)\s*\S+.*worker-svc/,
          /^docker\s+update\s+worker-svc\s+.*(-m|--memory)/,
        ],
        output: [
          "worker-svc memory limit updated: 256MiB -> 1GiB",
          "Memory steady at 42% · Restarts stopped · Queue draining",
        ],
        isSolution: true,
      },
      {
        id: "wrong-prune-mem",
        label: "docker system prune -af",
        command: "docker system prune -af",
        kind: "fix",
        patterns: [/^docker\s+system\s+prune\b/],
        output: [
          "Reclaimed 120MB disk space — worker-svc still hit 256MiB and OOMKilled.",
        ],
        wrongFixReason:
          "Pruning frees disk space, not container RAM. Raise worker-svc's memory limit instead.",
      },
    ],
    resolutionSummary:
      "Raising the container memory cap from 256MiB to 1GiB stopped the OOM loop and cleared the queue backlog.",
  },
];

export function matchShellCommand(
  raw: string,
  scenario: IncidentScenario
): ShellCommandAction | null {
  const normalized = raw.trim().replace(/\s+/g, " ");
  if (!normalized) return null;
  for (const cmd of scenario.commands) {
    if (normalized === cmd.command) return cmd;
    if (cmd.patterns.some((p) => p.test(normalized))) return cmd;
  }
  return null;
}
