"use client";

import { useRef } from "react";
import { motion, useInView, useScroll, useSpring, useTransform } from "motion/react";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { CommitPipelineStage } from "./commit-pipeline-stage";

const STAGES = [
  {
    id: "scan",
    label: "Scan",
    title: "Every change gets tested and scanned",
    body: "Shared GitLab CI/CD templates run tests, SonarQube, Trivy image scans, and Gitleaks secret checks on every service push. If any gate fails, image publish and deploy stop until the finding is fixed.",
    tools: ["GitLab CI/CD", "SonarQube", "Trivy", "Gitleaks"],
  },
  {
    id: "deploy",
    label: "Deploy",
    title: "Clean containers land on the servers",
    body: "Once checks pass, Docker Compose deploys each verified microservice onto its target server across seven Linux VPS hosts. I manage host access, firewall rules, Nginx reverse proxies, and TLS certificates so traffic reaches the right service.",
    tools: ["Docker Compose", "Linux VPS", "Nginx", "TLS"],
  },
  {
    id: "trace",
    label: "Trace",
    title: "Logs and server metrics sit side by side",
    body: "Instead of SSHing into seven Linux VPS hosts one by one during an incident, Promtail ships logs from multiple microservices to Loki while Prometheus collects host metrics from all seven servers. Both sit on one Grafana timeline so we can see what failed first.",
    tools: ["Grafana", "Prometheus", "Loki", "Promtail"],
  },
] as const;

type Stage = (typeof STAGES)[number];

function StageSection({ stage }: { stage: Stage }) {
  const ref = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const inView = useInView(cardRef, { amount: 0.15 });
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const progress = useSpring(scrollYProgress, { stiffness: 180, damping: 28 });
  const y = useTransform(progress, [0, 0.38], [32, 0]);
  const headingId = `release-${stage.id}-heading`;

  return (
    <section
      id={`release-${stage.id}`}
      ref={ref}
      aria-labelledby={headingId}
      className="release-step scroll-mt-24"
    >
      <div className="release-step-copy">
        <p className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider text-accent-foreground">
          {stage.label}
        </p>
        <h3 id={headingId} className="m-0 text-2xl font-semibold leading-snug text-balance text-foreground sm:text-3xl">
          {stage.title}
        </h3>
        <p className="prose-measure mt-4 mb-0 text-base leading-relaxed text-pretty text-muted-foreground">
          {stage.body}
        </p>
        <ul className="mt-4 flex flex-wrap gap-1.5 p-0 list-none" aria-label={`${stage.label} tools`}>
          {stage.tools.map((tool) => (
            <li key={tool} className="work-skill-tag">
              {tool}
            </li>
          ))}
        </ul>
      </div>

      <motion.div
        ref={cardRef}
        className="release-step-card"
        style={reducedMotion ? { y: 0 } : { y }}
      >
        <CommitPipelineStage
          stage={stage.id}
          label={stage.label}
          inView={inView}
          reducedMotion={reducedMotion}
          scrollProgress={progress}
        />
      </motion.div>
    </section>
  );
}

export function InvestigationScroll() {
  return (
    <div className="content-width pb-0! scroll-mt-24" id="fintech-microservices-observability">
      <div className="max-w-2xl">
        <h2 className="m-0 text-balance">
          What happens after a <em>commit?</em>
        </h2>
        <p className="prose-measure mt-5 mb-0 text-lg leading-relaxed text-pretty text-muted-foreground">
          I run multiple microservices across seven Linux VPS hosts. Here is how
          a code change gets checked, deployed, and traced when something
          breaks.
        </p>
      </div>

      <div className="release-steps">
        {STAGES.map((stage) => (
          <StageSection key={stage.id} stage={stage} />
        ))}
      </div>
    </div>
  );
}
