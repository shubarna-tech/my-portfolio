export interface InvestigationStep {
  readonly id: string;
  readonly number: string;
  readonly prompt: string;
  readonly body: string;
  readonly annotation: string;
}

export interface ExpandableStory {
  readonly id: string;
  readonly title: string;
  readonly domain: string;
  readonly impact: string;
  readonly tools: readonly string[];
  readonly story: string;
  readonly result: string;
}

export type ReleaseLayerId = "base-os" | "app-packages" | "ci-secrets";

export interface ReleaseLayerSpec {
  readonly id: ReleaseLayerId;
  readonly label: string;
  readonly badge: string;
  readonly gateStatus: string;
  readonly isFlagged: boolean;
  readonly remediation: string;
}

export type AwsRoleId = "operator" | "service";

export interface AwsRoleSpec {
  readonly id: AwsRoleId;
  readonly label: string;
  readonly badge: string;
  readonly permissionSummary: string;
}

export type NetworkHopId = "dns" | "firewall" | "proxy" | "app";

export interface NetworkHopSpec {
  readonly id: NetworkHopId;
  readonly number: string;
  readonly shortLabel: string;
  readonly nodeLabel: string;
  readonly isFault: boolean;
  readonly statusBadge: string;
  readonly diagnosticCheck: string;
  readonly faultNote: string;
  readonly confirmation: string;
}

export const INVESTIGATION_INTRO = {
  id: "fintech-microservices-observability",
  domain: "Infrastructure & Observability",
  lead: "I run multiple microservices across seven Linux VPS hosts.",
  question: "When a service breaks, how do you find out why?",
  context:
    "Multiple microservices share seven Linux VPS hosts behind Nginx reverse proxies with TLS. SSHing into hosts one by one slows down triage, so I put microservice logs and host metrics in one Grafana view.",
} as const;

export const INVESTIGATION_STEPS: readonly InvestigationStep[] = [
  {
    id: "step-logs",
    number: "01",
    prompt: "What did the service log?",
    body: "Promtail reads logs from multiple microservices and ships them to Loki. Instead of opening seven SSH sessions, developers and I can search service errors from one log stream.",
    annotation: "Microservice logs -> Promtail -> Loki",
  },
  {
    id: "step-metrics",
    number: "02",
    prompt: "What was the server doing?",
    body: "A service error rarely tells the whole story on its own. Prometheus pulls CPU, memory, disk, and service health from all seven Linux VPS hosts so host load sits next to microservice errors.",
    annotation: "7 Linux VPS hosts -> Prometheus",
  },
  {
    id: "step-compare",
    number: "03",
    prompt: "Line up the same minute.",
    body: "Both streams sit on one Grafana timeline. Lining up microservice logs against host metrics lets the team see what tripped first and hand off a real fix.",
    annotation: "Loki + Prometheus -> Grafana timeline",
  },
];

export const EXPANDABLE_STORIES: readonly ExpandableStory[] = [
  {
    id: "gated-gitlab-cicd-dotnet",
    title: "Unblock and secure .NET releases",
    domain: "Release Security & CI/CD",
    impact: "Every .NET release checks code, container CVEs, and secrets before deploy",
    tools: [
      "GitLab CI/CD",
      ".NET",
      "SonarQube",
      "Trivy",
      "Gitleaks",
      "Docker Compose",
    ],
    story:
      "I built shared GitLab CI/CD templates for .NET services. Each pipeline runs tests and scans code, container images and secrets before Docker Compose deploys to seven Linux hosts.",
    result:
      "When a build stalls, I check the runner, registry certificate and DNS. If Trivy flags a vulnerability, I work with developers to update the package or base image and rerun the scan.",
  },
  {
    id: "aws-iac-iam-security",
    title: "Provision AWS infrastructure and triage alerts",
    domain: "Cloud Infrastructure & IAM",
    impact: "Repeatable Terraform and Ansible AWS setup with least-privilege IAM",
    tools: [
      "AWS EC2",
      "VPC",
      "IAM",
      "S3",
      "Terraform",
      "Ansible",
      "CloudWatch",
      "CloudTrail",
      "Prometheus",
      "Grafana",
    ],
    story:
      "I used Terraform and Ansible to provision EC2 instances, VPCs and S3 buckets. I configured IAM roles and security groups to control who could access each resource.",
    result:
      "I investigated alerts with CloudWatch, CloudTrail, Prometheus and Grafana. I documented the cause and impact of each incident and tracked the fix.",
  },
  {
    id: "network-security-platform-services",
    title: "Harden network access and debug service routing",
    domain: "Network Security & Routing",
    impact: "Firewall and VPN perimeter controls, SIEM forwarding, and steady routing",
    tools: [
      "Linux",
      "FortiGate",
      "IPsec VPN",
      "Nginx",
      "DNS & TLS",
      "SIEM",
      "YARP",
      "Keycloak",
      "RabbitMQ",
    ],
    story:
      "I configure firewall policies, IPsec tunnels and VLAN access. I manage Nginx routing, internal DNS and TLS certificates, and forward security logs for analysis.",
    result:
      "I worked with developers and QA to trace routing and authentication failures across environments. I also maintained YARP, Keycloak and RabbitMQ.",
  },
];

export const RELEASE_LAYER_MAP: Readonly<Record<ReleaseLayerId, ReleaseLayerSpec>> = {
  "base-os": {
    id: "base-os",
    label: "Base OS layer",
    badge: "CVE flagged",
    gateStatus: "Blocked",
    isFlagged: true,
    remediation:
      "Trivy flagged a vulnerable OS package in the runtime layer and stopped publish. Update the .NET base image tag in the Dockerfile and rerun the pipeline.",
  },
  "app-packages": {
    id: "app-packages",
    label: "App packages",
    badge: "Scanned",
    gateStatus: "Verified",
    isFlagged: false,
    remediation:
      "SonarQube and Trivy inspect NuGet dependencies during CI; if a package alert appears, bump the dependency in the service project before merging.",
  },
  "ci-secrets": {
    id: "ci-secrets",
    label: "CI secrets",
    badge: "Guarded",
    gateStatus: "Verified",
    isFlagged: false,
    remediation:
      "Gitleaks checks commits and build context so tokens never land in an image layer; revoke any leaked key and store it in protected CI variables.",
  },
};

export const RELEASE_LAYER_SPECS: readonly ReleaseLayerSpec[] = [
  RELEASE_LAYER_MAP["base-os"],
  RELEASE_LAYER_MAP["app-packages"],
  RELEASE_LAYER_MAP["ci-secrets"],
];

export const AWS_ROLE_MAP: Readonly<Record<AwsRoleId, AwsRoleSpec>> = {
  operator: {
    id: "operator",
    label: "Operator role",
    badge: "Scoped EC2",
    permissionSummary:
      "Operator role crosses the IAM boundary for scoped EC2 administration and CloudTrail triage, without unrestricted S3 bucket access.",
  },
  service: {
    id: "service",
    label: "Service role",
    badge: "Scoped S3 + EC2",
    permissionSummary:
      "Service role attaches to the EC2 workload inside the VPC so the application can read and write only its designated S3 bucket prefix.",
  },
};

export const AWS_ROLE_SPECS: readonly AwsRoleSpec[] = [
  AWS_ROLE_MAP.operator,
  AWS_ROLE_MAP.service,
];

export const NETWORK_HOP_MAP: Readonly<Record<NetworkHopId, NetworkHopSpec>> = {
  dns: {
    id: "dns",
    number: "01",
    shortLabel: "DNS",
    nodeLabel: "01 DNS",
    isFault: false,
    statusBadge: "Healthy",
    diagnosticCheck:
      "Confirm internal DNS resolves the service name to the active reverse-proxy address rather than a stale host record.",
    faultNote: "Illustrative fault: hop 03 Proxy (TLS) failed.",
    confirmation:
      "Query internal DNS from the client subnet and verify the returned address matches the active proxy VIP.",
  },
  firewall: {
    id: "firewall",
    number: "02",
    shortLabel: "Firewall",
    nodeLabel: "02 Firewall",
    isFault: false,
    statusBadge: "Healthy",
    diagnosticCheck:
      "Check FortiGate policy rules, VLAN segmentation, and IPsec tunnel state between the caller and the proxy subnet.",
    faultNote: "Illustrative fault: hop 03 Proxy (TLS) failed.",
    confirmation:
      "Inspect firewall session counters and tunnel status to confirm packets pass cleanly to the proxy port.",
  },
  proxy: {
    id: "proxy",
    number: "03",
    shortLabel: "Proxy",
    nodeLabel: "03 Proxy (TLS)",
    isFault: true,
    statusBadge: "Fault here",
    diagnosticCheck:
      "Inspect Nginx virtual host routing, upstream definitions, and the presented TLS certificate chain.",
    faultNote: "Illustrative fault: hop 03 Proxy (TLS) failed.",
    confirmation:
      "Run a TLS handshake check against the proxy and read the Nginx error log to confirm the rejected certificate or upstream route.",
  },
  app: {
    id: "app",
    number: "04",
    shortLabel: "App",
    nodeLabel: "04 App",
    isFault: false,
    statusBadge: "Downstream",
    diagnosticCheck:
      "Verify the YARP gateway or microservice listener is bound on its port and passing local health checks.",
    faultNote: "Illustrative fault: hop 03 Proxy (TLS) failed.",
    confirmation:
      "Check the local service health endpoint on the host to verify the app itself responds once proxy routing is corrected.",
  },
};

export const NETWORK_HOP_SPECS: readonly NetworkHopSpec[] = [
  NETWORK_HOP_MAP.dns,
  NETWORK_HOP_MAP.firewall,
  NETWORK_HOP_MAP.proxy,
  NETWORK_HOP_MAP.app,
];

/** Preserved combined list of case study IDs for hash fragment handling */
export const CASE_STUDY_IDS = [
  INVESTIGATION_INTRO.id,
  ...EXPANDABLE_STORIES.map((s) => s.id),
] as const;
