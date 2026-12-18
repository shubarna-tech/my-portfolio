"use client";

import { useCallback, useState } from "react";
import { Lightbulb, Shuffle, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";

type NoteCategory =
  | "all"
  | "linux-containers"
  | "cicd-security"
  | "observability"
  | "cloud-recovery";

interface DevOpsNote {
  readonly id: string;
  readonly category: Exclude<NoteCategory, "all">;
  readonly badge: string;
  readonly title: string;
  readonly insight: string;
  readonly command?: string;
}

const CATEGORY_FILTERS: readonly { id: NoteCategory; label: string }[] = [
  { id: "all", label: "All notes" },
  { id: "linux-containers", label: "Linux & Containers" },
  { id: "cicd-security", label: "CI/CD & Security" },
  { id: "observability", label: "Observability" },
  { id: "cloud-recovery", label: "Cloud & Recovery" },
] as const;

const DEVOPS_NOTES: readonly DevOpsNote[] = [
  {
    id: "ss-before-nginx",
    category: "linux-containers",
    badge: "LINUX TIP",
    title: "Check the listener before restarting Nginx",
    insight:
      "Half of 502 Bad Gateway spikes come from a stopped upstream container or mismatched port, not the reverse proxy itself. Verify what is actually listening first.",
    command: "ss -tulpn | grep 8080",
  },
  {
    id: "pin-base-digests",
    category: "linux-containers",
    badge: "DOCKER IDEA",
    title: "Copy lockfiles first and pin base digests",
    insight:
      "Copying package manifests before application source keeps Docker layer caches warm, while pinning base-image digests stops a floating tag from breaking Friday's release.",
    command: "docker build --pull -t app:sha .",
  },
  {
    id: "fail-fast-cve",
    category: "cicd-security",
    badge: "CI/CD NOTE",
    title: "Fix CVE and secret failures before push",
    insight:
      "Waiving a Trivy or Gitleaks failure ships technical debt straight to production. Fixing a vulnerable base layer in CI takes minutes compared to an emergency patch later.",
    command: "trivy image --severity HIGH,CRITICAL app:latest",
  },
  {
    id: "correlate-one-timeline",
    category: "observability",
    badge: "OBSERVABILITY",
    title: "Put logs and host metrics on one timeline",
    insight:
      "Correlating Loki application errors beside Prometheus CPU, memory, and disk I/O immediately separates an application crash from host resource exhaustion.",
  },
  {
    id: "small-terraform-plans",
    category: "cloud-recovery",
    badge: "CLOUD OPS",
    title: "Keep Terraform plans small and review IAM diffs",
    insight:
      "Scoping state per environment keeps plans readable line by line, making it easy to verify least-privilege IAM boundaries before applying changes.",
    command: "terraform plan -out=tfplan",
  },
  {
    id: "trace-network-order",
    category: "observability",
    badge: "NETWORKING",
    title: "Trace timeouts in hop order, not by guessing",
    insight:
      "When a healthy local service times out externally, walk the exact path in order: DNS resolution → firewall policy → reverse proxy TLS → upstream socket.",
  },
  {
    id: "disk-and-inodes",
    category: "linux-containers",
    badge: "LINUX OPS",
    title: "Graph disk space and inodes next to CPU",
    insight:
      "A silent 99% root partition stalls log shippers, container writes, and CI runners all at once. Alert early and rotate runaway logs instead of running broad deletes.",
    command: "df -h && df -i",
  },
  {
    id: "test-snapshot-restore",
    category: "cloud-recovery",
    badge: "RECOVERY",
    title: "A backup you have never restored is a guess",
    insight:
      "Scheduled snapshots only count once you have timed an actual restore drill into an isolated environment and verified the application boots cleanly against it.",
  },
  {
    id: "alert-cert-expiry",
    category: "cicd-security",
    badge: "TLS & CERTS",
    title: "Monitor certificate expiry, never a calendar",
    insight:
      "Alert on TLS and internal registry certificate expiry 30 days ahead in Prometheus so renewals happen calmly during work hours instead of on a weekend.",
    command: "openssl s_client -connect host:443 -servername host",
  },
] as const;

export function DevOpsNotesSection() {
  const [activeCategory, setActiveCategory] = useState<NoteCategory>("all");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const visibleNotes =
    activeCategory === "all"
      ? DEVOPS_NOTES
      : DEVOPS_NOTES.filter((note) => note.category === activeCategory);

  const handleShuffle = useCallback(() => {
    const pool = visibleNotes.length > 0 ? visibleNotes : DEVOPS_NOTES;
    const currentIndex = pool.findIndex((n) => n.id === highlightedId);
    const nextIndex =
      pool.length <= 1
        ? 0
        : (currentIndex + 1 + Math.floor(Math.random() * (pool.length - 1))) %
          pool.length;
    const picked = pool[nextIndex];
    if (picked) {
      setHighlightedId(picked.id);
    }
  }, [highlightedId, visibleNotes]);

  return (
    <section
      id="notes"
      tabIndex={-1}
      aria-labelledby="notes-heading"
      className="content-width scroll-mt-24 border-t border-border outline-none"
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="mb-2 inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-accent-foreground">
            <Lightbulb className="size-3.5" aria-hidden="true" />
            <span>Field notes &amp; ideas</span>
          </p>
          <h2 id="notes-heading">
            Practical DevOps <em>tips &amp; ideas.</em>
          </h2>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:text-lg">
            Short production habits, troubleshooting shortcuts, and engineering
            notes I reach for when keeping releases safe and servers steady.
          </p>
        </div>

        <button
          type="button"
          onClick={handleShuffle}
          className="inline-flex min-h-11 w-fit shrink-0 cursor-pointer items-center gap-2 rounded-full border border-border-strong bg-card px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Shuffle className="size-4" aria-hidden="true" />
          <span>Pick a random tip</span>
        </button>
      </div>

      {/* Category Filter Pills */}
      <div
        role="group"
        aria-label="Filter DevOps tips by topic"
        className="mt-7 flex flex-wrap items-center gap-2"
      >
        {CATEGORY_FILTERS.map((cat) => {
          const isSelected = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                setActiveCategory(cat.id);
                setHighlightedId(null);
              }}
              className={cn(
                "min-h-10 cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                isSelected
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground",
              )}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Editorial Notes Grid */}
      <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visibleNotes.map((note) => {
          const isHighlighted = highlightedId === note.id;
          return (
            <article
              key={note.id}
              className={cn(
                "flex flex-col justify-between rounded-2xl border bg-card p-5 transition-colors duration-200",
                isHighlighted
                  ? "border-primary bg-accent/55 ring-1 ring-primary/30"
                  : "border-border hover:border-border-strong",
              )}
            >
              <div>
                <span className="inline-flex items-center rounded-full bg-surface-subtle px-2.5 py-0.5 font-mono text-[11px] font-bold tracking-[0.05em] text-accent-foreground">
                  {note.badge}
                </span>
                <h3 className="mt-3 text-base font-semibold leading-snug tracking-tight text-foreground">
                  {note.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {note.insight}
                </p>
              </div>

              {note.command && (
                <div className="mt-4 flex items-center gap-2 rounded-lg border border-border bg-surface-subtle px-3 py-2 font-mono text-xs text-foreground">
                  <Terminal
                    className="size-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <code className="min-w-0 truncate">{note.command}</code>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
