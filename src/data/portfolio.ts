export const email = "shubarnaadhikari4@gmail.com";
export const phone = "+977 9867373215";
export const phoneHref = "tel:+9779867373215";
export const resume = "/Shubarna_Adhikari_cv.pdf";

export const SOCIAL_LINKS = {
  github: "https://github.com/shubarna-tech?tab=repositories",
  linkedin: "https://www.linkedin.com/in/shubarna-adhikari-894760272",
} as const;

export interface ToolkitTask {
  readonly id:
    | "cloud"
    | "cicd"
    | "containers"
    | "monitoring"
    | "security"
    | "automation";
  readonly task: string;
  readonly shortLabel: string;
  readonly decision: string;
  readonly detail: string;
  readonly tools: readonly string[];
  readonly caseId: string;
  readonly caseLabel: string;
}

export interface Testimonial {
  readonly id: string;
  readonly quote: string;
  readonly author: string;
  readonly role: string;
  readonly relationship: string;
}

export interface FunFact {
  readonly id: string;
  readonly prompt: string;
  readonly answer: string;
  readonly photoSrc?: string;
  readonly photoAlt?: string;
}

export const SITE_CONFIG = {
  siteUrl: process.env["NEXT_PUBLIC_SITE_URL"] ?? "https://shubarna.com.np",
  name: "Shubarna Adhikari",
  role: "DevOps Engineer",
  location: "Kathmandu, Nepal",
  heroHeading: "Hi, I’m Shubarna Adhikari.",
  heroSubheading: "DevOps Engineer based in Kathmandu, Nepal",
  heroIntro:
    "DevOps Engineer focused on production infrastructure, security-gated CI/CD, and observability. I build repeatable cloud environments, harden release pipelines, and trace production failures down to root cause.",
  aboutParagraph:
    "I actually enjoy the part of a release where something breaks and a developer and I have to track down why. Sometimes it's a failed GitLab job. Sometimes it's updating a base image together after a security scan. Now I'm building on my AWS background to go deeper into cloud security.",
  contactInvitation:
    "Open to DevOps and cloud security roles where I can put my work with AWS access controls, Linux servers, and release security to work.",
  tagline:
    "DevOps Engineer focused on production infrastructure, security-gated CI/CD, and observability.",
  education: {
    degree: "Bachelor of Science in Computer Science & Information Technology",
    institution: "Prime College, Tribhuvan University",
    location: "Kathmandu, Nepal",
  },
  knowsAbout: [
    "AWS",
    "Linux",
    "Terraform",
    "Ansible",
    "Docker",
    "Kubernetes",
    "GitLab CI/CD",
    "Prometheus",
    "Grafana",
    "Loki",
    "Promtail",
    "Trivy",
    "Gitleaks",
    "SonarQube",
    "Wazuh",
    "FortiGate",
    "Cloud Security",
  ] as const,
} as const;

export type WorkspacePaneId = "terminal" | "routing" | "timeline";

export interface ProductionWorkItem {
  readonly id: string;
  readonly pane: WorkspacePaneId;
  readonly paneLabel: string;
  readonly title: string;
  readonly action: string;
  readonly focusCommand: string;
}

export const ABOUT_NARRATIVE =
  "I got into DevOps by sitting with developers to debug failed releases, where a single broken dependency or DNS record could keep a healthy service offline. Across fintech infrastructure and cloud environments, I’ve built repeatable deployments, gated pipelines against vulnerable images and leaked secrets, and traced production incidents down to the host. Now I’m building on my AWS and Linux background to go deeper into cloud security.";

export const CURRENT_EXPERIENCE = {
  role: "DevOps Engineer",
  summary:
    "I build CI/CD pipelines, Linux host infrastructure, network routing, and Grafana observability for fintech microservices.",
} as const;

export const PRODUCTION_WORK: readonly ProductionWorkItem[] = [
  {
    id: "pipelines",
    pane: "terminal",
    paneLabel: "Terminal / Runner",
    title: "Unblock stalled .NET pipelines",
    action:
      "I trace failing builds to Docker-based GitLab Runners, internal registry certificates, or Trivy image findings and work with developers to fix them.",
    focusCommand: "$ gitlab-runner verify",
  },
  {
    id: "iac",
    pane: "terminal",
    paneLabel: "Terminal / Runner",
    title: "Codify AWS infrastructure and access",
    action:
      "I provisioned EC2, VPC, and S3 environments with Terraform and Ansible, scoping access through least-privilege IAM roles and security groups.",
    focusCommand: "$ terraform plan -out=iam.tfplan",
  },
  {
    id: "observability",
    pane: "timeline",
    paneLabel: "Timeline",
    title: "Correlate service errors with host load",
    action:
      "I align Promtail and Loki application logs alongside Prometheus CPU and memory metrics in Grafana across Linux servers.",
    focusCommand: "09:40 -> 09:42 · Loki logs + Prometheus CPU",
  },
  {
    id: "networking",
    pane: "routing",
    paneLabel: "Routing Sketch",
    title: "Trace traffic through firewalls and proxies",
    action:
      "I follow unreachable requests across internal DNS, FortiGate firewall policies, IPsec VPN tunnels, and Nginx reverse proxies.",
    focusCommand: "DNS -> Firewall -> Nginx -> Service",
  },
  {
    id: "automation",
    pane: "terminal",
    paneLabel: "Terminal / Runner",
    title: "Automate routine Ubuntu operations",
    action:
      "I script recurring server maintenance with Bash and cron and run self-hosted platform tools such as Vaultwarden via Docker Compose.",
    focusCommand: "$ crontab -l | grep compose-check",
  },
] as const;

export const TOOLKIT_TASKS: readonly ToolkitTask[] = [
  {
    id: "cloud",
    task: "Provision cloud hosts",
    shortLabel: "Cloud Infrastructure",
    decision: "Keep access rules consistent across hosts.",
    detail:
      "I manage firewalls and service access across seven Linux VPS hosts. I used IAM roles and security groups to control access to AWS resources.",
    tools: ["AWS EC2", "VPC", "IAM", "S3", "Linux VPS", "Basic GCP"],
    caseId: "aws-iac-iam-security",
    caseLabel: "Read the cloud infrastructure story",
  },
  {
    id: "cicd",
    task: "Check a release",
    shortLabel: "CI/CD & Release",
    decision: "Block unsafe images before they ship.",
    detail:
      "My shared GitLab pipelines test .NET services and scan for code issues, vulnerable packages and leaked secrets. If a check fails, I work with developers to fix it before publishing the image.",
    tools: ["GitLab CI/CD", "SonarQube", "Trivy", "Gitleaks", "Jenkins", "GitHub Actions", "Azure DevOps"],
    caseId: "gated-gitlab-cicd-dotnet",
    caseLabel: "Read the release security story",
  },
  {
    id: "containers",
    task: "Package and run containers",
    shortLabel: "Containers",
    decision: "Build in CI and deploy with Compose.",
    detail:
      "I run Docker-based GitLab Runners and manage certificates for the internal registry. I use Docker Compose to deploy .NET services and Vaultwarden.",
    tools: ["Docker", "Docker Compose", "Kubernetes (EKS & On-Prem)", "GitLab Runners"],
    caseId: "gated-gitlab-cicd-dotnet",
    caseLabel: "See how container releases ship",
  },
  {
    id: "monitoring",
    task: "Investigate a failure",
    shortLabel: "Observability",
    decision: "Compare service logs with host metrics.",
    detail:
      "I use Grafana to line up Loki logs with Prometheus metrics from seven Linux hosts. That lets me check whether a service error coincided with a spike in CPU or memory.",
    tools: ["Grafana", "Prometheus", "Loki", "Promtail", "Tempo", "CloudWatch", "CloudTrail"],
    caseId: "release-trace",
    caseLabel: "Walk through the monitoring setup",
  },
  {
    id: "security",
    task: "Secure network access",
    shortLabel: "Security & Network",
    decision: "Control access and log connections.",
    detail:
      "I configure FortiGate policies and IPsec tunnels, then forward security logs for review. I also manage Nginx routing and TLS certificates for public services.",
    tools: ["FortiGate", "IPsec VPN", "Nginx", "TLS", "Wazuh (SIEM)", "Keycloak", "Vaultwarden"],
    caseId: "network-security-platform-services",
    caseLabel: "Read the network security story",
  },
  {
    id: "automation",
    task: "Automate repeatable setup",
    shortLabel: "Automation & IaC",
    decision: "Make server setup repeatable.",
    detail:
      "I used Terraform and Ansible to provision AWS environments. I use Bash and cron to automate routine Ubuntu maintenance.",
    tools: ["Terraform", "Ansible", "Bash", "Python", "cron"],
    caseId: "aws-iac-iam-security",
    caseLabel: "Read how setups stay repeatable",
  },
];

/**
 * Intentionally empty until Shubarna approves verbatim quotes for publication.
 * Empty state renders nothing (no heading, link, spacing, or placeholder).
 */
export const TESTIMONIALS: readonly Testimonial[] = [];

/**
 * Intentionally empty until Shubarna shares personal answers/photos.
 * Empty state renders nothing (no heading, link, spacing, or placeholder).
 */
export const FUN_FACTS: readonly FunFact[] = [];
