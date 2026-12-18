export type MetricSeverity = "ok" | "warn" | "critical";

export type MissionId =
  | "stuck-delivery-502"
  | "disk-full-99"
  | "oom-restart-loop";

export interface LiveMetricSpec {
  readonly id: string;
  readonly label: string;
  readonly unit: string;
  readonly brokenRange: readonly [number, number];
  readonly healthyRange: readonly [number, number];
  readonly brokenSeverity: MetricSeverity;
  readonly max: number;
  readonly slaThreshold: number;
  readonly thresholdDirection: "above" | "below";
  readonly pattern: "spike" | "sawtooth" | "pegged" | "normal";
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

export interface RoomNodeSpec {
  readonly id: string;
  readonly plainLabel: string;
  readonly techLabel: string;
  readonly brokenStatusLabel: string;
  readonly fixedStatusLabel: string;
  readonly resolvedStatusLabel: string;
  readonly brokenTone: "ok" | "warn" | "critical";
  readonly inspectActionId: string;
  readonly plainSummary: string;
  readonly opsEquivalent: string;
}

export interface InspectActionSpec {
  readonly id: string;
  readonly plainLabel: string;
  readonly opsLabel: string;
  readonly command: string;
  readonly patterns: readonly RegExp[];
  readonly output: readonly string[];
  readonly plainClue: string;
  readonly opsClue: string;
  readonly evidenceId: string;
  readonly extraEvidenceIds?: readonly string[];
  readonly guideReaction: string;
}

export interface RepairActionSpec {
  readonly id: string;
  readonly plainLabel: string;
  readonly opsLabel: string;
  readonly command: string;
  readonly patterns: readonly RegExp[];
  readonly outcome: "safe" | "wrong" | "unsafe";
  readonly output: readonly string[];
  readonly whatChanged: string;
  readonly whyStillBroken: string;
  readonly guideReaction: string;
  readonly debriefRepairText: string;
}

export interface VerificationGateSpec {
  readonly id: string;
  readonly plainLabel: string;
  readonly opsLabel: string;
  readonly command: string;
  readonly patterns: readonly RegExp[];
  readonly output: readonly string[];
  readonly passMessage: string;
  readonly guideReactionPartial: string;
}

export interface DebriefSpec {
  readonly badgeLabel: string;
  readonly rootCause: string;
  readonly userImpact: string;
  readonly verificationSummary: string;
  readonly preventionIdea: string;
}

export interface IncidentScenario {
  readonly id: MissionId;
  readonly numberLabel: string;
  readonly code: string;
  readonly shortTabLabel: string;
  readonly plainTitle: string;
  readonly title: string;
  readonly host: string;
  readonly hostFiles: string;
  readonly alertSummary: string;
  readonly plainOverview: string;
  readonly openingGuideLine: string;
  readonly startGuideLine: string;
  readonly hintStep1: string;
  readonly hintStep2: string;
  readonly hintTargetNodeId: string;
  readonly requiredEvidenceIds: readonly string[];
  readonly minRequiredEvidenceCount: number;
  readonly distractorNote: string;
  readonly roomNodes: readonly RoomNodeSpec[];
  readonly metrics: readonly [LiveMetricSpec, LiveMetricSpec, LiveMetricSpec];
  readonly brokenLogs: readonly LiveLogLine[];
  readonly healthyLogs: readonly LiveLogLine[];
  readonly services: readonly ServiceNodeSpec[];
  readonly inspectActions: readonly InspectActionSpec[];
  readonly repairActions: readonly RepairActionSpec[];
  readonly verificationGates: readonly [
    VerificationGateSpec,
    VerificationGateSpec,
  ];
  readonly debrief: DebriefSpec;
}

export const INCIDENT_SCENARIOS: readonly [
  IncidentScenario,
  IncidentScenario,
  IncidentScenario,
] = [
  {
    id: "stuck-delivery-502",
    numberLabel: "Mission 1",
    code: "INC-01",
    shortTabLabel: "1 · Stuck delivery",
    plainTitle: "The delivery is stuck",
    title: "502 after deploy",
    host: "app-01",
    hostFiles: "docker-compose.yml  nginx.conf  api/",
    alertSummary:
      "HTTP 502 rate spiked right after the latest release went live, while host CPU stayed calm at ~22%.",
    plainOverview:
      "Visitors are knocking on the door, but the new app release is waiting at a different door number.",
    openingGuideLine: "Let's see where the message stopped.",
    startGuideLine:
      "Tap Visitor, Gateway, and App to see where the message got stuck.",
    hintStep1:
      "Compare which door Gateway is knocking on with which door App is actually listening on. CPU is calm, so the server isn't overloaded.",
    hintStep2:
      "Tap Gateway (ss -lnt) and App (docker logs api) to compare door :8080 and door :8081.",
    hintTargetNodeId: "app",
    requiredEvidenceIds: ["gateway-port-8080", "app-port-8081"],
    minRequiredEvidenceCount: 2,
    distractorNote: "Host CPU: 22% (calm — not overloaded)",
    roomNodes: [
      {
        id: "visitor",
        plainLabel: "Visitor",
        techLabel: "Client · :443",
        brokenStatusLabel: "502 error",
        fixedStatusLabel: "Ready",
        resolvedStatusLabel: "200 OK",
        brokenTone: "warn",
        inspectActionId: "inspect-visitor",
        plainSummary:
          "Visitors reach the front door cleanly, then get a '502 stuck' message.",
        opsEquivalent: "curl -sI http://gateway/health",
      },
      {
        id: "gateway",
        plainLabel: "Gateway",
        techLabel: "Nginx · expects :8080",
        brokenStatusLabel: "Waiting :8080",
        fixedStatusLabel: "Matched",
        resolvedStatusLabel: "200 OK",
        brokenTone: "ok",
        inspectActionId: "inspect-gateway",
        plainSummary:
          "Gateway is awake and waiting to hand deliveries to door :8080.",
        opsEquivalent: "ss -lnt",
      },
      {
        id: "app",
        plainLabel: "App",
        techLabel: "api container · :8081",
        brokenStatusLabel: "Wrong door :8081",
        fixedStatusLabel: "Online",
        resolvedStatusLabel: "Healthy",
        brokenTone: "critical",
        inspectActionId: "inspect-app",
        plainSummary:
          "App's new release started on door :8081 instead of door :8080.",
        opsEquivalent: "docker logs api",
      },
    ],
    metrics: [
      {
        id: "http-5xx",
        label: "HTTP 502 errors",
        unit: "%",
        brokenRange: [62, 74],
        healthyRange: [0, 1],
        brokenSeverity: "critical",
        max: 100,
        slaThreshold: 5,
        thresholdDirection: "above",
        pattern: "spike",
      },
      {
        id: "latency",
        label: "p95 wait time",
        unit: "ms",
        brokenRange: [980, 1280],
        healthyRange: [20, 32],
        brokenSeverity: "warn",
        max: 1500,
        slaThreshold: 250,
        thresholdDirection: "above",
        pattern: "spike",
      },
      {
        id: "cpu",
        label: "Host CPU (calm)",
        unit: "%",
        brokenRange: [19, 24],
        healthyRange: [22, 29],
        brokenSeverity: "ok",
        max: 100,
        slaThreshold: 80,
        thresholdDirection: "above",
        pattern: "normal",
      },
    ],
    brokenLogs: [
      {
        time: "09:41:01",
        service: "nginx",
        level: "error",
        message:
          "connect() failed (111: Connection refused) while connecting to upstream 127.0.0.1:8080",
      },
      {
        time: "09:41:02",
        service: "api",
        level: "warn",
        message:
          "Release v2.4.1 listening on 0.0.0.0:8081 (PORT=8081); health check on :8080 timed out",
      },
      {
        time: "09:41:04",
        service: "nginx",
        level: "error",
        message: "Returned HTTP 502 Bad Gateway to visitor (GET /health)",
      },
    ],
    healthyLogs: [
      {
        time: "09:41:24",
        service: "api",
        level: "info",
        message: "Upstream port aligned — serving health checks with 200 OK",
      },
      {
        time: "09:41:25",
        service: "nginx",
        level: "info",
        message: "Gateway -> App delivery succeeded (HTTP 200 OK, 24ms)",
      },
    ],
    services: [
      {
        name: "nginx (Gateway)",
        role: "Front proxy · :80 / :443",
        brokenStatus: "DEGRADED",
        brokenDetail: "Healthy, forwarding to :8080 (refused)",
        healthyDetail: "Routing cleanly to App (200 OK)",
      },
      {
        name: "api (App)",
        role: "Backend service",
        brokenStatus: "DOWN",
        brokenDetail: "Listening on :8081 instead of :8080 (unhealthy)",
        healthyDetail: "Listening and passing health checks",
      },
      {
        name: "app-01 CPU",
        role: "Host processor",
        brokenStatus: "UP",
        brokenDetail: "22% load — plenty of headroom (distractor)",
        healthyDetail: "24% load — steady",
      },
    ],
    inspectActions: [
      {
        id: "inspect-visitor",
        plainLabel: "Check the visitor",
        opsLabel: "curl -sI http://gateway/health",
        command: "curl -sI http://gateway/health",
        patterns: [/^curl\s+.*gateway\/health/i, /^curl\s+-[a-z]*i/i],
        output: [
          "HTTP/1.1 502 Bad Gateway",
          "X-Proxy: nginx (gateway reached, upstream :8080 refused connection)",
        ],
        plainClue:
          "Visitor reaches Gateway, then stops with a '502 stuck delivery' error.",
        opsClue:
          "Gateway receives client requests cleanly and returns 502 from upstream :8080.",
        evidenceId: "visitor-502",
        guideReaction:
          "Visitors reach the Gateway fine, so the block is between Gateway and App.",
      },
      {
        id: "inspect-gateway",
        plainLabel: "Check the gateway",
        opsLabel: "ss -lnt",
        command: "ss -lnt",
        patterns: [
          /^(sudo\s+)?ss\s+-(?=.*[tl])(?=.*n)[tulnpa]+$/,
          /^(sudo\s+)?netstat\b/,
        ],
        output: [
          "State   Local Address:Port   Process",
          "LISTEN  0.0.0.0:80           nginx (proxy -> upstream 127.0.0.1:8080)",
          "LISTEN  0.0.0.0:8081         api (new release)",
          "# Nothing listening on :8080",
        ],
        plainClue:
          "Gateway is healthy and waiting on door :8080, while :8081 is open instead.",
        opsClue:
          "ss -lnt shows nginx proxies to :8080, but only :8081 has a listener.",
        evidenceId: "gateway-port-8080",
        guideReaction:
          "Gateway is healthy and waiting on door :8080 — now check the App!",
      },
      {
        id: "inspect-app",
        plainLabel: "Check the app",
        opsLabel: "docker logs api",
        command: "docker logs api",
        patterns: [/^docker\s+logs\b.*\bapi\b/],
        output: [
          "09:41:02 INF  api v2.4.1 booted with PORT=8081",
          "09:41:02 WRN  Listening on 0.0.0.0:8081 (expected :8080)",
          "09:41:03 ERR  Healthcheck on :8080 failing: connection refused",
        ],
        plainClue:
          "App's new release is listening on door :8081 instead of :8080 (CPU is calm at 22%).",
        opsClue:
          "docker logs api confirms v2.4.1 bound :8081 instead of :8080 while CPU stayed at 22%.",
        evidenceId: "app-port-8081",
        guideReaction:
          "Aha! App is on door :8081 instead of :8080. Now pick a safe fix below.",
      },
      {
        id: "inspect-containers",
        plainLabel: "Check running apps",
        opsLabel: "docker ps -a",
        command: "docker ps -a",
        patterns: [
          /^docker\s+ps(\s+(-a|--all))?$/,
          /^docker\s+container\s+ls(\s+(-a|--all))?$/,
        ],
        output: [
          "NAMES    IMAGE       STATUS                    PORTS",
          "nginx    nginx:1.27  Up 14 days                0.0.0.0:80->80/tcp",
          "api      api:v2.4.1  Up 2 mins (unhealthy)     0.0.0.0:8081->8081/tcp",
        ],
        plainClue:
          "App container is up (v2.4.1) on port :8081, marked unhealthy on :8080.",
        opsClue:
          "docker ps -a shows api:v2.4.1 is running but unhealthy because its port shifted to :8081.",
        evidenceId: "app-port-8081",
        guideReaction:
          "App is running release v2.4.1 on port :8081 instead of :8080.",
      },
    ],
    repairActions: [
      {
        id: "fix-rollback",
        plainLabel: "Use the last working release",
        opsLabel: "docker compose up -d --force-recreate api",
        command: "docker compose up -d --force-recreate api",
        patterns: [
          /^docker[\s-]compose\s+up\b.*api/,
          /^rollback\s+api\b/i,
          /^docker\s+compose\s+rollback\b/,
        ],
        outcome: "safe",
        output: [
          "[+] Rolling back api from v2.4.1 -> v2.4.0 ...",
          "Listening on 0.0.0.0:8080 — matching Gateway upstream :8080",
          "App container online. Run both recovery checks to close the incident.",
        ],
        whatChanged: "App switched back to v2.4.0 on door :8080.",
        whyStillBroken: "",
        guideReaction:
          "Nice! App is back on door :8080. Now run both tests below to confirm delivery works.",
        debriefRepairText:
          "Rolled back api to the last healthy release (v2.4.0) listening on :8080.",
      },
      {
        id: "fix-match-gateway",
        plainLabel: "Match gateway to door :8081",
        opsLabel: "sed -i 's/8080/8081/' nginx.conf && nginx -s reload",
        command: "sed -i 's/8080/8081/' nginx.conf && nginx -s reload",
        patterns: [
          /^sed\b.*8081.*nginx/,
          /^(sudo\s+)?update-upstream\b.*8081/,
          /^nginx-upstream\s+8081$/,
        ],
        outcome: "safe",
        output: [
          "Updated nginx upstream target: 127.0.0.1:8080 -> 127.0.0.1:8081",
          "nginx reloaded — Gateway and App now agree on :8081.",
          "App reachable. Run both recovery checks to close the incident.",
        ],
        whatChanged: "Gateway updated to knock on door :8081.",
        whyStillBroken: "",
        guideReaction:
          "Nice! Gateway now knocks on door :8081. Run both tests below to confirm.",
        debriefRepairText:
          "Updated Gateway upstream configuration from :8080 to :8081 and reloaded Nginx.",
      },
      {
        id: "wrong-restart-gateway",
        plainLabel: "Restart the gateway",
        opsLabel: "systemctl reload nginx",
        command: "systemctl reload nginx",
        patterns: [
          /^(sudo\s+)?systemctl\s+(reload|restart)\s+nginx$/,
          /^(sudo\s+)?nginx\s+-s\s+reload$/,
          /^docker\s+restart\s+nginx$/,
        ],
        outcome: "wrong",
        output: [
          "Gateway restarted in 0.4s — still forwarding to :8080 while App listens on :8081.",
        ],
        whatChanged: "Gateway restarted, but App is still on door :8081.",
        whyStillBroken:
          "The gateway was already healthy. Restarting it without matching the door number leaves the message stuck.",
        guideReaction:
          "Gateway restarted, but the two doors still don't match. Try another fix!",
        debriefRepairText: "",
      },
    ],
    verificationGates: [
      {
        id: "test-delivery",
        plainLabel: "Send a test delivery",
        opsLabel: "curl -i http://gateway/api/health",
        command: "curl -i http://gateway/api/health",
        patterns: [
          /^curl\s+.*gateway/i,
          /^curl\s+.*localhost\/(api\/)?health/i,
        ],
        output: [
          "HTTP/1.1 200 OK",
          '{"status":"ok","route":"visitor -> gateway -> app","latencyMs":24}',
        ],
        passMessage: "Test delivery arrived through the gateway (200 OK).",
        guideReactionPartial:
          "The test delivery went all the way through! Now check the app light.",
      },
      {
        id: "check-app-light",
        plainLabel: "Check the app light",
        opsLabel: "curl -s http://api/healthz",
        command: "curl -s http://api/healthz",
        patterns: [
          /^curl\s+.*api(:808[01])?\/healthz/i,
          /^curl\s+.*127\.0\.0\.1:808[01]/,
          /^docker\s+inspect\b.*health/i,
        ],
        output: [
          '{"upstream":"healthy","port":"aligned","checks":"passing"}',
        ],
        passMessage: "App upstream health light is green and passing.",
        guideReactionPartial:
          "App light is green! Now send a test delivery to confirm visitors get through.",
      },
    ],
    debrief: {
      badgeLabel: "Delivery restored",
      rootCause:
        "The new release bound port :8081 while the gateway still routed upstream traffic to :8080.",
      userImpact:
        "Visitors hit HTTP 502 error pages immediately after the deploy, while server CPU stayed low (~22%).",
      verificationSummary:
        "A test request through the gateway returned 200 OK and the upstream app health check passed.",
      preventionIdea:
        "Add a deploy gate that tests a request through the proxy and verifies the listening port matches upstream config before completing rollout.",
    },
  },
  {
    id: "disk-full-99",
    numberLabel: "Mission 2",
    code: "INC-02",
    shortTabLabel: "2 · Storage full",
    plainTitle: "Storage is full",
    title: "Disk at 99%",
    host: "vps-02",
    hostFiles: "/var/log/app/  /srv/app/  promtail.yml",
    alertSummary:
      "Root filesystem reached 99% full (420MB free); I/O wait spiked and log shipping to the collector stalled.",
    plainOverview:
      "The storage cabinet is jammed at 99%, so fresh logs have nowhere to land.",
    openingGuideLine: "The storage cabinet is packed to 99%.",
    startGuideLine:
      "Tap the cabinet compartments to find which drawer filled up the storage.",
    hintStep1:
      "Look inside each storage compartment and check the log collector to see what took all the space.",
    hintStep2:
      "Tap Runaway logs (df -h and du -xhd1 /var) and Log collector to confirm the full drawer.",
    hintTargetNodeId: "runaway-logs",
    requiredEvidenceIds: ["disk-99", "var-logs-49g", "collector-waiting"],
    minRequiredEvidenceCount: 2,
    distractorNote: "System files (14GB) & App data (16GB) are normal",
    roomNodes: [
      {
        id: "system-files",
        plainLabel: "System files",
        techLabel: "/usr · 14GB (18%)",
        brokenStatusLabel: "Normal",
        fixedStatusLabel: "Normal",
        resolvedStatusLabel: "Normal",
        brokenTone: "ok",
        inspectActionId: "inspect-system-files",
        plainSummary:
          "Operating system files take 14GB — completely normal and healthy.",
        opsEquivalent: "du -sh /usr",
      },
      {
        id: "app-data",
        plainLabel: "App data",
        techLabel: "/srv/app · 16GB (20%)",
        brokenStatusLabel: "Normal",
        fixedStatusLabel: "Normal",
        resolvedStatusLabel: "Normal",
        brokenTone: "ok",
        inspectActionId: "inspect-app-data",
        plainSummary:
          "Active application data uses 16GB and should not be deleted.",
        opsEquivalent: "du -sh /srv/app",
      },
      {
        id: "runaway-logs",
        plainLabel: "Runaway logs",
        techLabel: "/var/log · 49GB (99% disk)",
        brokenStatusLabel: "99% FULL",
        fixedStatusLabel: "Trimmed 1.2GB",
        resolvedStatusLabel: "38% used",
        brokenTone: "critical",
        inspectActionId: "inspect-var-logs",
        plainSummary:
          "Unrotated debug logs grew to 49GB in /var/log, filling the disk to 99%.",
        opsEquivalent: "du -xhd1 /var",
      },
      {
        id: "log-collector",
        plainLabel: "Log collector",
        techLabel: "promtail · :3100",
        brokenStatusLabel: "Waiting",
        fixedStatusLabel: "Ready",
        resolvedStatusLabel: "Receiving",
        brokenTone: "warn",
        inspectActionId: "inspect-collector",
        plainSummary:
          "The log collector stopped writing checkpoints because zero disk space is left.",
        opsEquivalent: "journalctl -u promtail -n 10",
      },
    ],
    metrics: [
      {
        id: "disk-used",
        label: "Root disk used",
        unit: "%",
        brokenRange: [98, 99],
        healthyRange: [38, 40],
        brokenSeverity: "critical",
        max: 100,
        slaThreshold: 85,
        thresholdDirection: "above",
        pattern: "pegged",
      },
      {
        id: "io-wait",
        label: "Disk I/O wait",
        unit: "%",
        brokenRange: [58, 76],
        healthyRange: [3, 6],
        brokenSeverity: "warn",
        max: 100,
        slaThreshold: 25,
        thresholdDirection: "above",
        pattern: "spike",
      },
      {
        id: "log-ingest",
        label: "Collector logs/sec",
        unit: "/s",
        brokenRange: [0, 0],
        healthyRange: [48, 58],
        brokenSeverity: "critical",
        max: 80,
        slaThreshold: 20,
        thresholdDirection: "below",
        pattern: "pegged",
      },
    ],
    brokenLogs: [
      {
        time: "14:12:03",
        service: "promtail",
        level: "error",
        message: "write /tmp/positions.yaml: no space left on device (ENOSPC)",
      },
      {
        time: "14:12:06",
        service: "app-worker",
        level: "warn",
        message: "/var/log/app/debug.log reached 49GB without log rotation",
      },
      {
        time: "14:12:08",
        service: "systemd",
        level: "error",
        message: "promtail.service stalled — waiting for free disk space",
      },
    ],
    healthyLogs: [
      {
        time: "14:12:34",
        service: "logrotate",
        level: "info",
        message: "Rotated & trimmed /var/log/app/*.log — reclaimed 47.8GB",
      },
      {
        time: "14:12:36",
        service: "promtail",
        level: "info",
        message: "Resumed streaming — fresh test log accepted by collector (54/s)",
      },
    ],
    services: [
      {
        name: "/dev/vda1 (Storage)",
        role: "Root filesystem · 80GB",
        brokenStatus: "DOWN",
        brokenDetail: "99% full (420MB free) — ENOSPC",
        healthyDetail: "38% used (49.6GB free)",
      },
      {
        name: "/var/log/app",
        role: "Application logs",
        brokenStatus: "DEGRADED",
        brokenDetail: "49GB unrotated debug logs",
        healthyDetail: "1.2GB rotated · retention 7d",
      },
      {
        name: "Log collector",
        role: "promtail -> Loki :3100",
        brokenStatus: "DOWN",
        brokenDetail: "Waiting — cannot save positions",
        healthyDetail: "Streaming fresh logs (54/s)",
      },
    ],
    inspectActions: [
      {
        id: "inspect-df",
        plainLabel: "Check disk meter",
        opsLabel: "df -h",
        command: "df -h",
        patterns: [/^df(\s+-[a-z]*h[a-z]*)?(\s+\S+)?$/],
        output: [
          "Filesystem   Size  Used  Avail  Use%  Mounted on",
          "/dev/vda1     80G   79G   420M   99%  /",
        ],
        plainClue: "Main storage cabinet /dev/vda1 is 99% full (only 420MB left).",
        opsClue: "df -h shows /dev/vda1 is at 99% capacity (420MB available).",
        evidenceId: "disk-99",
        guideReaction: "Storage is 99% full — check which drawer holds the extra files.",
      },
      {
        id: "inspect-var-logs",
        plainLabel: "Inspect Runaway logs",
        opsLabel: "du -xhd1 /var",
        command: "du -xhd1 /var",
        patterns: [/^du\s+-[a-z]*\s+\/var/, /^du\s+-xhd1\s+\/var/],
        output: [
          "49G    /var/log   <-- unrotated app debug logs",
          "1.4G   /var/lib",
          "320M   /var/cache",
          "# df -h: /dev/vda1 79G/80G (99% full)",
        ],
        plainClue:
          "Runaway logs in /var/log grew to 49GB, pushing the cabinet to 99% full.",
        opsClue:
          "du -xhd1 /var shows /var/log consuming 49GB of the 80GB root disk.",
        evidenceId: "var-logs-49g",
        extraEvidenceIds: ["disk-99"],
        guideReaction:
          "Found the culprit! Runaway logs took 49GB. Check the Log collector too, or pick a safe cleanup.",
      },
      {
        id: "inspect-collector",
        plainLabel: "Check Log collector",
        opsLabel: "journalctl -u promtail -n 10",
        command: "journalctl -u promtail -n 10",
        patterns: [
          /^(sudo\s+)?journalctl\b.*promtail/,
          /^curl\b.*3100\/ready/,
        ],
        output: [
          "promtail: write /tmp/positions.yaml: no space left on device",
          "Loki :3100 ready, waiting for promtail stream to resume",
        ],
        plainClue:
          "Log collector stalled because there is no free space to track sent logs.",
        opsClue:
          "promtail failed on ENOSPC while Loki :3100 sits ready for incoming logs.",
        evidenceId: "collector-waiting",
        guideReaction:
          "The log collector is waiting for space. Rotate and trim the old logs safely!",
      },
      {
        id: "inspect-system-files",
        plainLabel: "Check System files",
        opsLabel: "du -sh /usr",
        command: "du -sh /usr",
        patterns: [/^du\s+-sh\s+\/usr/],
        output: ["14G    /usr (normal OS packages — keep intact)"],
        plainClue: "System files (/usr) are only 14GB and working normally.",
        opsClue: "/usr uses 14GB — normal OS baseline.",
        evidenceId: "system-files-ok",
        guideReaction:
          "System files are normal at 14GB. Look for the overflowing drawer.",
      },
      {
        id: "inspect-app-data",
        plainLabel: "Check App data",
        opsLabel: "du -sh /srv/app",
        command: "du -sh /srv/app",
        patterns: [/^du\s+-sh\s+\/srv\/app/],
        output: ["16G    /srv/app (active app storage — healthy)"],
        plainClue: "App data (/srv/app) is steady at 16GB — keep intact.",
        opsClue: "/srv/app uses 16GB — steady application data.",
        evidenceId: "app-data-ok",
        guideReaction:
          "App data is steady at 16GB. Check the Runaway logs drawer next.",
      },
    ],
    repairActions: [
      {
        id: "fix-rotate-logs",
        plainLabel: "Rotate and trim old logs",
        opsLabel: "logrotate -f /etc/logrotate.d/app && systemctl restart promtail",
        command: "logrotate -f /etc/logrotate.d/app && systemctl restart promtail",
        patterns: [
          /^(sudo\s+)?logrotate\b/,
          /^(sudo\s+)?truncate\b.*\/var\/log\/app/,
          /^trim-logs\b/i,
        ],
        outcome: "safe",
        output: [
          "Rotating /var/log/app/debug.log (kept latest 1.2GB, archived & trimmed 47.8GB)",
          "Storage /dev/vda1 dropped from 99% -> 38% (49.6GB free)",
          "promtail restarted cleanly — ready to ship logs.",
        ],
        whatChanged: "Old logs trimmed safely; storage meter dropped to 38%.",
        whyStillBroken: "",
        guideReaction:
          "Storage dropped to 38%! Now check free space and send a test log to the collector.",
        debriefRepairText:
          "Ran targeted log rotation on /var/log/app to reclaim 47.8GB and restarted the log collector.",
      },
      {
        id: "unsafe-delete-var",
        plainLabel: "Delete everything in /var",
        opsLabel: "rm -rf /var/*",
        command: "rm -rf /var/*",
        patterns: [/^(sudo\s+)?rm\s+(-[a-z]*\s+)*\/var(\/\*)?$/],
        outcome: "unsafe",
        output: [
          "SAFETY GUARD: Blocked destructive `rm -rf /var/*`!",
          "Deleting all of /var would wipe /var/lib databases, package metadata, and runtime sockets.",
        ],
        whatChanged:
          "Safety check stopped deletion before databases and system files in /var were wiped.",
        whyStillBroken:
          "Broadly deleting /var destroys critical app state alongside logs. Target only old logs via log rotation.",
        guideReaction:
          "Whoa! Deleting everything in /var is unsafe because it holds app databases too. Choose targeted log rotation instead.",
        debriefRepairText: "",
      },
      {
        id: "wrong-restart-collector",
        plainLabel: "Restart the log collector",
        opsLabel: "systemctl restart promtail",
        command: "systemctl restart promtail",
        patterns: [
          /^(sudo\s+)?systemctl\s+(restart|reload)\s+promtail$/,
          /^(sudo\s+)?service\s+promtail\s+restart$/,
        ],
        outcome: "wrong",
        output: [
          "promtail restarted, then halted immediately: write /tmp/positions.yaml: no space left on device.",
        ],
        whatChanged:
          "Log collector restarted briefly, then stopped again on a 99% full disk.",
        whyStillBroken:
          "Restarting the collector does not create free space. Trim the 49GB runaway logs first.",
        guideReaction:
          "The collector restarted, but the cabinet is still 99% full! Free up the runaway logs first.",
        debriefRepairText: "",
      },
    ],
    verificationGates: [
      {
        id: "check-free-space",
        plainLabel: "Check free space",
        opsLabel: "df -h",
        command: "df -h",
        patterns: [/^df(\s+-[a-z]*h[a-z]*)?(\s+\S+)?$/],
        output: [
          "Filesystem   Size  Used  Avail  Use%  Mounted on",
          "/dev/vda1     80G   30G   49.6G  38%  /",
        ],
        passMessage:
          "Free space confirmed at 49.6GB (38% used — well below 85% threshold).",
        guideReactionPartial:
          "Plenty of free space is back! Now send a test log to make sure the collector receives it.",
      },
      {
        id: "send-test-log",
        plainLabel: "Send a test log",
        opsLabel: "curl -s localhost:3100/ready",
        command: "curl -s localhost:3100/ready",
        patterns: [
          /^curl\b.*3100\/ready/,
          /^logger\b/,
          /^send-test-log$/i,
        ],
        output: [
          "200 OK · Collector healthy — ingested test log event (54 lines/sec)",
        ],
        passMessage:
          "Fresh test log arrived cleanly at the log collector.",
        guideReactionPartial:
          "Test log arrived at the collector! Now check free space to finish.",
      },
    ],
    debrief: {
      badgeLabel: "Storage cleared",
      rootCause:
        "Unrotated application debug logs filled 49GB inside /var/log, saturating the 80GB root disk at 99%.",
      userImpact:
        "Disk I/O stalled and log shipping halted with ENOSPC errors, leaving services blind without fresh logs.",
      verificationSummary:
        "Disk usage confirmed down to 38% (49.6GB free) and a live test log event reached the collector.",
      preventionIdea:
        "Enforce daily logrotate size caps with compression and alert at 80% disk usage before reaching 99%.",
    },
  },
  {
    id: "oom-restart-loop",
    numberLabel: "Mission 3",
    code: "INC-03",
    shortTabLabel: "3 · App restarts",
    plainTitle: "App keeps restarting",
    title: "OOM restart loop",
    host: "vps-03",
    hostFiles: "docker-compose.yml  api/  host-memory.conf",
    alertSummary:
      "Container memory hits a sawtooth 98% peak every 90 seconds before crashing (Exit 137 OOMKilled), while the host has 4.8GiB RAM free.",
    plainOverview:
      "The app keeps running out of its tiny memory box and restarting, even though the room around it has tons of spare space.",
    openingGuideLine: "The app keeps crashing and starting over.",
    startGuideLine:
      "Tap the App and the Memory limit meter to see why it keeps restarting.",
    hintStep1:
      "Compare how much memory the App is allowed to use with how much spare memory the Host machine actually has.",
    hintStep2:
      "Tap App (docker inspect api) and Memory limit vs. Host headroom (docker stats --no-stream).",
    hintTargetNodeId: "memory-headroom",
    requiredEvidenceIds: ["oom-exit-137", "cap-256-host-4g"],
    minRequiredEvidenceCount: 2,
    distractorNote: "Host server has 4.8 GiB free RAM out of 8.0 GiB",
    roomNodes: [
      {
        id: "ingress",
        plainLabel: "Ingress",
        techLabel: "Traffic · 42 req/s",
        brokenStatusLabel: "Queueing",
        fixedStatusLabel: "Flowing",
        resolvedStatusLabel: "200 OK",
        brokenTone: "warn",
        inspectActionId: "inspect-ingress",
        plainSummary:
          "Customer requests arrive fine, then pile up every time the app restarts.",
        opsEquivalent: "free -h",
      },
      {
        id: "app-restarting",
        plainLabel: "App (restarting)",
        techLabel: "api · Exit 137 (6x)",
        brokenStatusLabel: "Restarting",
        fixedStatusLabel: "Steady",
        resolvedStatusLabel: "Stable UP",
        brokenTone: "critical",
        inspectActionId: "inspect-api-oom",
        plainSummary:
          "App crashed 6 times with Out-Of-Memory (Exit 137) right when its memory hit 256 MiB.",
        opsEquivalent: "docker inspect api",
      },
      {
        id: "memory-headroom",
        plainLabel: "Memory limit vs. Host headroom",
        techLabel: "256 MiB cap / 4.8 GiB free",
        brokenStatusLabel: "Cap too small",
        fixedStatusLabel: "Headroom OK",
        resolvedStatusLabel: "42% steady",
        brokenTone: "warn",
        inspectActionId: "inspect-docker-stats",
        plainSummary:
          "App is trapped in a tiny 256 MiB box while the host server has 4.8 GiB spare memory.",
        opsEquivalent: "docker stats --no-stream",
      },
    ],
    metrics: [
      {
        id: "app-mem",
        label: "App memory % of cap",
        unit: "%",
        brokenRange: [72, 99],
        healthyRange: [40, 44],
        brokenSeverity: "critical",
        max: 100,
        slaThreshold: 80,
        thresholdDirection: "above",
        pattern: "sawtooth",
      },
      {
        id: "restarts",
        label: "Restarts / 10m",
        unit: "",
        brokenRange: [5, 7],
        healthyRange: [0, 0],
        brokenSeverity: "warn",
        max: 10,
        slaThreshold: 1,
        thresholdDirection: "above",
        pattern: "spike",
      },
      {
        id: "host-free",
        label: "Host RAM free",
        unit: "GiB",
        brokenRange: [4.8, 4.9],
        healthyRange: [4.1, 4.2],
        brokenSeverity: "ok",
        max: 8,
        slaThreshold: 1.5,
        thresholdDirection: "below",
        pattern: "normal",
      },
    ],
    brokenLogs: [
      {
        time: "18:04:11",
        service: "kernel",
        level: "error",
        message: "Memory cgroup out of memory: Killed process 4812 (api)",
      },
      {
        time: "18:04:12",
        service: "dockerd",
        level: "warn",
        message: "Container api exited with code 137 (OOMKilled=true, limit=256MiB)",
      },
      {
        time: "18:04:14",
        service: "ingress",
        level: "warn",
        message: "Dropped 18 active customer checks during container restart",
      },
    ],
    healthyLogs: [
      {
        time: "18:04:42",
        service: "dockerd",
        level: "info",
        message: "api memory allocation healthy — OOM counter stays at 0",
      },
      {
        time: "18:04:46",
        service: "api",
        level: "info",
        message: "Serving 200 OK steadily at 42% memory headroom",
      },
    ],
    services: [
      {
        name: "api (App)",
        role: "Backend service",
        brokenStatus: "DOWN",
        brokenDetail: "OOMKilled (Exit 137) · 256MiB cap",
        healthyDetail: "Running steadily · 0 restarts",
      },
      {
        name: "Ingress",
        role: "Customer traffic · :443",
        brokenStatus: "DEGRADED",
        brokenDetail: "Failing checks during restarts",
        healthyDetail: "All checks returning 200 OK",
      },
      {
        name: "vps-03 Host",
        role: "Linux host · 8GiB RAM",
        brokenStatus: "UP",
        brokenDetail: "4.8GiB RAM free (plenty of headroom)",
        healthyDetail: "4.1GiB RAM free · healthy",
      },
    ],
    inspectActions: [
      {
        id: "inspect-api-oom",
        plainLabel: "Inspect App crashes",
        opsLabel: "docker inspect api",
        command: "docker inspect api",
        patterns: [/^docker\s+inspect\b.*\bapi\b/, /^dmesg\b.*oom/i],
        output: [
          "Status: restarting · ExitCode: 137 · OOMKilled: true",
          "HostConfig.Memory: 268435456 (256MiB) · RestartCount: 6",
        ],
        plainClue:
          "App was stopped by the system (Exit 137 Out-Of-Memory) 6 times at its 256 MiB cap.",
        opsClue:
          "docker inspect api shows OOMKilled=true (ExitCode 137) with a 256MiB limit.",
        evidenceId: "oom-exit-137",
        guideReaction:
          "The App keeps running out of its 256 MiB limit! Check how much memory the host has spare.",
      },
      {
        id: "inspect-docker-stats",
        plainLabel: "Check memory limit & headroom",
        opsLabel: "docker stats --no-stream",
        command: "docker stats --no-stream",
        patterns: [/^docker\s+stats\b/],
        output: [
          "NAME    CPU %   MEM USAGE / LIMIT    MEM %",
          "api     28.1%   251MiB / 256MiB      98.0%",
          "# Host vps-03 free memory: 4.8GiB / 8.0GiB available",
        ],
        plainClue:
          "App is using 251 of 256 MiB (98%), while the host still has 4.8 GiB free!",
        opsClue:
          "docker stats shows api pinned at 98% of 256MiB despite 4.8GiB host headroom.",
        evidenceId: "cap-256-host-4g",
        guideReaction:
          "The host has 4.8 GiB free! Give the app a safe memory limit or roll back the heavy release.",
      },
      {
        id: "inspect-ingress",
        plainLabel: "Check Ingress & host RAM",
        opsLabel: "free -h",
        command: "free -h",
        patterns: [/^free(\s+-[a-z]*h[a-z]*)?$/],
        output: [
          "               total    used    free    available",
          "Mem:           8.0Gi   2.9Gi   4.2Gi        4.8Gi",
          "# Ingress healthy; requests drop only when api restarts",
        ],
        plainClue:
          "Host server has 4.8 GiB of available memory; Ingress is waiting on App.",
        opsClue:
          "free -h confirms 4.8GiB available RAM on host vps-03.",
        evidenceId: "host-headroom-4g",
        guideReaction:
          "Host memory has plenty of room (4.8 GiB free) — check the App's own limit.",
      },
      {
        id: "inspect-ps-oom",
        plainLabel: "Check app uptime",
        opsLabel: "docker ps -a",
        command: "docker ps -a",
        patterns: [/^docker\s+ps(\s+(-a|--all))?$/],
        output: [
          "NAMES  STATUS                       PORTS",
          "api    Up 9 seconds (restarting)    8080/tcp",
        ],
        plainClue: "App container has been up only 9 seconds and keeps restarting.",
        opsClue: "docker ps -a confirms api is caught in a rapid restart loop.",
        evidenceId: "oom-exit-137",
        guideReaction:
          "App only stays up a few seconds before restarting — inspect it for crash details.",
      },
    ],
    repairActions: [
      {
        id: "fix-memory-limit",
        plainLabel: "Give the app a safe memory limit",
        opsLabel: "docker update --memory 1g api",
        command: "docker update --memory 1g api",
        patterns: [
          /^docker\s+update\s+.*(-m|--memory)\s*\S+.*\bapi\b/,
          /^docker\s+update\s+\bapi\b\s+.*(-m|--memory)/,
        ],
        outcome: "safe",
        output: [
          "Updated api memory cap: 256MiB -> 1GiB (bounded within 4.8GiB host headroom)",
          "Container stabilized at 42% memory — OOM restarts stopped.",
        ],
        whatChanged: "App memory limit raised safely from 256 MiB to 1 GiB.",
        whyStillBroken: "",
        guideReaction:
          "The sawtooth spike stopped! Now run both checks below to confirm stability.",
        debriefRepairText:
          "Raised api container memory limit from 256 MiB to a bounded 1 GiB within 4.8 GiB host headroom.",
      },
      {
        id: "fix-rollback-heavy",
        plainLabel: "Roll back the heavy release",
        opsLabel: "docker compose up -d --force-recreate api",
        command: "docker compose up -d --force-recreate api",
        patterns: [
          /^docker[\s-]compose\s+up\b.*\bapi\b/,
          /^rollback\s+api\b/i,
        ],
        outcome: "safe",
        output: [
          "[+] Rolling back api to light release v1.9.2 ...",
          "Memory footprint dropped to 148MiB / 256MiB (58%) — steady.",
        ],
        whatChanged:
          "Rolled back to the lighter previous release using only 148 MiB.",
        whyStillBroken: "",
        guideReaction:
          "The lighter release fits comfortably! Run both checks below to make sure it stays up.",
        debriefRepairText:
          "Rolled back api to the lighter release (148 MiB footprint), ending the OOM loop.",
      },
      {
        id: "wrong-restart-app",
        plainLabel: "Just restart the app",
        opsLabel: "docker restart api",
        command: "docker restart api",
        patterns: [/^docker\s+(restart|start)\s+\bapi\b$/],
        outcome: "wrong",
        output: [
          "api restarted for 14s, climbed back to 256MiB, and exited with code 137 (OOMKilled).",
        ],
        whatChanged:
          "App restarted briefly, then hit the same 256 MiB wall and crashed again.",
        whyStillBroken:
          "A plain restart keeps the exact same 256 MiB memory cap and workload, so the crash loop repeats.",
        guideReaction:
          "Restarting only gave it a few seconds before hitting 256 MiB again. Give it more room or roll back!",
        debriefRepairText: "",
      },
      {
        id: "wrong-prune-disk",
        plainLabel: "Clean unused disk files",
        opsLabel: "docker system prune -af",
        command: "docker system prune -af",
        patterns: [/^docker\s+(system|image|builder)\s+prune\b/],
        outcome: "wrong",
        output: [
          "Reclaimed 120MB of disk cache — api memory still maxed at 256MiB and OOMKilled.",
        ],
        whatChanged:
          "Freed a little disk space, but app RAM stayed pinned at 256 MiB.",
        whyStillBroken:
          "Disk cleanup does not add RAM. Raise the app's memory limit or roll back the heavy release.",
        guideReaction:
          "Cleaning disk files didn't give the app more memory! Adjust its memory cap or roll back.",
        debriefRepairText: "",
      },
    ],
    verificationGates: [
      {
        id: "customer-check",
        plainLabel: "Send a customer check",
        opsLabel: "curl -i http://api/healthz",
        command: "curl -i http://api/healthz",
        patterns: [/^curl\b.*api\/healthz/i, /^curl\b.*health/i],
        output: [
          "HTTP/1.1 200 OK",
          '{"status":"ready","oomKilled":false,"responseMs":31}',
        ],
        passMessage: "Customer health check returned 200 OK in 31ms.",
        guideReactionPartial:
          "Customer check returned 200 OK! Now watch the stability check to make sure it stays up.",
      },
      {
        id: "stability-watch",
        plainLabel: "Watch the stability check",
        opsLabel: "docker stats --no-stream",
        command: "docker stats --no-stream",
        patterns: [
          /^docker\s+stats\b/,
          /^docker\s+ps\b/,
          /^watch-stability$/i,
        ],
        output: [
          "Observation window complete: 0 restarts · memory steady at 42% · queue draining",
        ],
        passMessage:
          "Stability window passed: 0 restarts and steady memory usage.",
        guideReactionPartial:
          "App stayed steady with 0 restarts! Now send a customer check to close the incident.",
      },
    ],
    debrief: {
      badgeLabel: "App stabilized",
      rootCause:
        "The api container hit a tight 256 MiB cgroup memory ceiling (OOMKilled Exit 137) despite 4.8 GiB of free host RAM.",
      userImpact:
        "Customer requests dropped repeatedly during the container's 90-second restart loop.",
      verificationSummary:
        "A customer check returned 200 OK and the container stayed steady with zero restarts through the stability window.",
      preventionIdea:
        "Size container memory limits from staging load-test peaks with 30% headroom and alert on Exit 137 restarts.",
    },
  },
];
