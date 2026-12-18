"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { useAvatarHandoff, useIsCoarsePointer } from "@/lib/avatar-handoff";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

interface DevOpsTip {
  readonly category: string;
  readonly text: string;
}

const DEVOPS_TIPS: readonly DevOpsTip[] = [
  {
    category: "LINUX TIP",
    text: "Run `ss -tulpn` before restarting Nginx — half of 502 spikes come from a stopped upstream app, not the proxy.",
  },
  {
    category: "DOCKER IDEA",
    text: "Copy lockfiles before source code and pin base image digests so Docker layer caches stay fast and repeatable.",
  },
  {
    category: "CI/CD NOTE",
    text: "Fail pipelines on critical CVEs and leaked secrets before push — fixing a layer in CI takes minutes, not hours in prod.",
  },
  {
    category: "OBSERVABILITY",
    text: "Put Loki logs and Prometheus CPU on one timeline so you immediately see whether the app or host broke first.",
  },
  {
    category: "CLOUD OPS",
    text: "Keep Terraform plans small and review IAM diffs line by line so least-privilege boundaries stay tight before apply.",
  },
  {
    category: "INCIDENTS",
    text: "Check what changed last before guessing — config drift, route tables, and cert expiry outnumber code bugs.",
  },
  {
    category: "RECOVERY",
    text: "A backup you have never restored isn't a backup yet — test snapshot recovery drills before a real outage forces one.",
  },
  {
    category: "NETWORKING",
    text: "When a healthy local service times out externally, trace in order: DNS → firewall policy → reverse proxy → upstream.",
  },
  {
    category: "LINUX OPS",
    text: "Graph disk space and inode usage next to CPU — a silent 100% disk stalls databases and log shippers at the same time.",
  },
  {
    category: "CONTAINERS",
    text: "Set explicit memory limits and healthchecks on every container so one runaway worker can't take down the whole host.",
  },
] as const;

interface FloatingWhisper {
  readonly label: string;
  readonly top: string;
  readonly left: string;
  readonly rotate: string;
  readonly delay: string;
  readonly opacity: number;
}

const FLOATING_WHISPERS: readonly FloatingWhisper[] = [
  { label: "docker compose", top: "14%", left: "10%", rotate: "-3deg", delay: "0s", opacity: 0.42 },
  { label: "trivy scan", top: "28%", left: "16%", rotate: "2deg", delay: "-1.8s", opacity: 0.34 },
  { label: "ss -tulpn", top: "68%", left: "14%", rotate: "-2deg", delay: "-3.2s", opacity: 0.3 },
  { label: "loki + promql", top: "86%", left: "34%", rotate: "1deg", delay: "-0.9s", opacity: 0.36 },
  { label: "200 OK", top: "82%", left: "51%", rotate: "-1deg", delay: "-2.4s", opacity: 0.38 },
  { label: "terraform plan", top: "16%", left: "71%", rotate: "-3deg", delay: "-1.2s", opacity: 0.4 },
  { label: "nginx tls", top: "30%", left: "84%", rotate: "2deg", delay: "-2.9s", opacity: 0.36 },
  { label: "gitlab ci", top: "48%", left: "69%", rotate: "-1deg", delay: "-0.5s", opacity: 0.32 },
  { label: "<Pipeline />", top: "58%", left: "82%", rotate: "3deg", delay: "-3.7s", opacity: 0.38 },
  { label: "gitleaks", top: "66%", left: "75%", rotate: "-2deg", delay: "-1.6s", opacity: 0.28 },
  { label: "iptables", top: "78%", left: "65%", rotate: "2deg", delay: "-2.1s", opacity: 0.34 },
  { label: "0-downtime", top: "88%", left: "78%", rotate: "-1deg", delay: "-4.1s", opacity: 0.26 },
] as const;

export function HeroAvatarScene() {
  const reducedMotion = usePrefersReducedMotion();
  const coarsePointer = useIsCoarsePointer();
  const handoff = useAvatarHandoff();
  const staticMode = reducedMotion || coarsePointer;

  const [activeTipIndex, setActiveTipIndex] = useState<number | null>(null);
  const [isHopping, setIsHopping] = useState(false);

  const tipBubbleId = useId();
  const avatarButtonRef = useRef<HTMLButtonElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const lastTipIndexRef = useRef<number | null>(null);
  const hopTimerRef = useRef<number | null>(null);

  const isHandedOff = !staticMode && handoff === "companion";
  const visibleTipIndex = isHandedOff ? null : activeTipIndex;
  const visibleTip =
    visibleTipIndex !== null ? (DEVOPS_TIPS[visibleTipIndex] ?? null) : null;

  const triggerHop = useCallback(() => {
    if (staticMode) return;
    if (hopTimerRef.current !== null) {
      window.clearTimeout(hopTimerRef.current);
      hopTimerRef.current = null;
    }
    setIsHopping(false);
    window.requestAnimationFrame(() => {
      setIsHopping(true);
      hopTimerRef.current = window.setTimeout(() => {
        setIsHopping(false);
        hopTimerRef.current = null;
      }, 650);
    });
  }, [staticMode]);

  useEffect(() => {
    return () => {
      if (hopTimerRef.current !== null) {
        window.clearTimeout(hopTimerRef.current);
      }
    };
  }, []);

  const handleAvatarClick = useCallback(() => {
    const count = DEVOPS_TIPS.length;
    if (count === 0) return;
    const prev = lastTipIndexRef.current;
    let next = Math.floor(Math.random() * count);
    if (prev !== null && count > 1 && next === prev) {
      next = (next + 1) % count;
    }
    lastTipIndexRef.current = next;
    setActiveTipIndex(next);
    triggerHop();
  }, [triggerHop]);

  const handleCloseTip = useCallback(() => {
    setActiveTipIndex(null);
    avatarButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (visibleTipIndex === null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setActiveTipIndex(null);
        avatarButtonRef.current?.focus();
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (
        bubbleRef.current?.contains(target) ||
        avatarButtonRef.current?.contains(target)
      ) {
        return;
      }
      setActiveTipIndex(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [visibleTipIndex]);

  return (
    <figure
      className="hero-portrait-field relative m-0 flex w-full flex-col items-center justify-center"
      data-incident-scene
      data-phase="recovery"
      data-static={staticMode ? "true" : "false"}
    >
      <figcaption className="sr-only">
        Interactive 3D claymorphic portrait of Shubarna Adhikari surrounded by
        DevOps engineering terms. Click the portrait to reveal a practical
        DevOps thought or tip.
      </figcaption>

      {/* Subtle floating DevOps craft whispers rendered as decorative SVG (WCAG contrast clean) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1160 340"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 hidden h-full w-full select-none md:block"
      >
        {FLOATING_WHISPERS.map((item) => {
          const x = (parseFloat(item.left) / 100) * 1160;
          const y = (parseFloat(item.top) / 100) * 340;
          const deg = parseFloat(item.rotate);
          return (
            <g
              key={item.label}
              className={cn(!staticMode && "hero-whisper-float")}
              style={{ animationDelay: item.delay }}
            >
              <text
                x={x}
                y={y}
                transform={`rotate(${String(deg)} ${String(x)} ${String(y)})`}
                fill="currentColor"
                fillOpacity={item.opacity}
                fontSize="12"
                fontFamily="var(--font-mono), ui-monospace, monospace"
                className="text-muted-foreground"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Central Heroic Portrait Stage */}
      <div className="relative z-10 flex items-center justify-center pt-1">
        {/* Handwritten-style signature beside left cheek (desktop/tablet) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-[126px] top-[52%] hidden -translate-y-1/2 -rotate-[7deg] flex-col items-end sm:flex md:-left-[156px]"
        >
          <span
            className="text-[15px] italic leading-[1.2] font-medium text-primary md:text-[17px]"
            style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
          >
            Shubarna
            <br />
            Adhikari
          </span>
          <svg
            viewBox="0 0 68 10"
            className="mt-0.5 h-2.5 w-14 text-primary/80"
            fill="none"
          >
            <path
              d="M3 7.5C18 3.5 44 2.5 65 5"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Interactive Portrait Button */}
        <div
          data-hero-avatar
          data-avatar-state={isHandedOff ? "handed-off" : "visible"}
          className="relative flex flex-col items-center"
          style={{
            opacity: isHandedOff ? 0 : 1,
            transform: isHandedOff
              ? "translate3d(0, -14px, 0) scale(0.86)"
              : "translate3d(0, 0, 0) scale(1)",
            transition: staticMode
              ? "none"
              : isHandedOff
                ? "opacity 180ms cubic-bezier(0.23, 1, 0.32, 1), transform 180ms cubic-bezier(0.23, 1, 0.32, 1)"
                : "opacity 220ms cubic-bezier(0.23, 1, 0.32, 1) 40ms, transform 240ms cubic-bezier(0.23, 1, 0.32, 1)",
            willChange: staticMode ? "auto" : "transform, opacity",
          }}
        >
          <button
            ref={avatarButtonRef}
            type="button"
            onClick={handleAvatarClick}
            aria-label="Shubarna Adhikari — click for a DevOps thought or tip"
            aria-expanded={visibleTip !== null}
            aria-controls={visibleTip !== null ? tipBubbleId : undefined}
            className={cn(
              "group relative flex cursor-pointer flex-col items-center rounded-3xl p-1 transition-transform duration-200 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background",
              !staticMode && "hover:scale-[1.025] active:scale-[0.985]",
            )}
          >
            <div
              className={cn(
                "hero-portrait-mask relative size-[210px] sm:size-[250px] md:size-[276px]",
                isHopping && !staticMode && "avatar-living-recover",
              )}
            >
              <Image
                src="/logo.png"
                alt=""
                aria-hidden="true"
                width={276}
                height={276}
                priority
                draggable={false}
                className="h-full w-full select-none object-contain"
              />
            </div>
            <span className="sr-only">Click for a DevOps tip</span>
          </button>
        </div>

        {/* Click-for-Tip Speech Bubble */}
        {visibleTip !== null && (
          <div
            ref={bubbleRef}
            id={tipBubbleId}
            data-avatar-tip=""
            role="region"
            aria-label={`${visibleTip.category} from Shubarna`}
            className="absolute bottom-[calc(100%+6px)] left-1/2 z-30 w-[min(290px,calc(100vw-32px))] -translate-x-1/2 rounded-2xl border border-border-strong bg-[#faf8f4] p-3.5 text-left text-[#201e1b] shadow-[0_18px_36px_-10px_rgba(32,30,27,0.22)] md:bottom-auto md:left-[calc(100%+18px)] md:top-[16%] md:translate-x-0 dark:border-[rgba(244,242,236,0.24)] dark:bg-[#232730] dark:text-[#f4f2ec] dark:shadow-[0_20px_42px_-10px_rgba(0,0,0,0.72)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-[#fbf0eb] px-2 py-0.5 font-mono text-[10px] font-bold tracking-[0.06em] text-[#8c280d] dark:bg-[#4b2920] dark:text-[#ffc2ae]">
                {visibleTip.category}
              </span>
              <button
                type="button"
                onClick={handleCloseTip}
                aria-label="Close tip"
                className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-transparent text-[#59554e] transition-colors hover:border-border-strong hover:bg-[#efece5] hover:text-[#201e1b] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring dark:text-[#c7c2b8] dark:hover:bg-[#2f343e] dark:hover:text-[#f4f2ec]"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
            <p className="m-0 mt-1.5 text-[13px] leading-relaxed font-medium text-[#201e1b] dark:text-[#f4f2ec]">
              {visibleTip.text}
            </p>
            <p className="m-0 mt-1.5 font-mono text-[10px] text-[#59554e] dark:text-[#a8a49c]">
              Click portrait for another · Esc to close
            </p>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 border-r border-b border-border-strong bg-[#faf8f4] dark:border-[rgba(244,242,236,0.24)] dark:bg-[#232730]"
            />
          </div>
        )}
      </div>

      {/* Live region for screen readers */}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {visibleTip !== null ? `${visibleTip.category}: ${visibleTip.text}` : ""}
      </span>
    </figure>
  );
}
