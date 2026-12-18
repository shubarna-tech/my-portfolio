"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Menu,
  X,
} from "lucide-react";
import {
  SITE_CONFIG,
  SOCIAL_LINKS,
  email,
  phone,
  phoneHref,
  resume,
} from "@/data/portfolio";
import { getUiTransition } from "@/lib/motion-tokens";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { CvPreview } from "@/components/cv-preview";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const CvThumbnail = dynamic(() => import("./cv-thumbnail"), {
  ssr: false,
  loading: () => (
    <div
      aria-hidden="true"
      className="aspect-[210/297] w-full animate-pulse rounded-lg border border-black/10 bg-white shadow-sm"
    />
  ),
});

function formatKathmanduTime(): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kathmandu",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date());
  } catch {
    return "";
  }
}

const NAV_LINKS = [
  { id: "work", href: "#work", label: "Work" },
  { id: "about", href: "#about", label: "About" },
  { id: "toolkit", href: "#toolkit", label: "Toolkit" },
  { id: "play", href: "#play", label: "Play" },
  { id: "notes", href: "#notes", label: "Notes" },
  { id: "contact", href: "#contact", label: "Contact" },
] as const;

type SectionId = (typeof NAV_LINKS)[number]["id"];

export function SiteHeader() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [cvOpen, setCvOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId | null>(null);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const [hoverReveal, setHoverReveal] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "fallback">("idle");
  const [localTime, setLocalTime] = useState<string>("");
  const reducedMotion = usePrefersReducedMotion();
  const contactBtnRef = useRef<HTMLButtonElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const pendingNavTargetRef = useRef<string | null>(null);
  const hiddenOnScrollRef = useRef(false);
  const hoverRevealRef = useRef(false);
  const activeSectionRef = useRef<SectionId | null>(null);

  useEffect(() => {
    if (!popoverOpen) return;
    setLocalTime(formatKathmanduTime());
    const id = window.setInterval(() => {
      setLocalTime(formatKathmanduTime());
    }, 30_000);
    return () => {
      window.clearInterval(id);
    };
  }, [popoverOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const elements = new Map<SectionId, HTMLElement>();
    const elementToId = new Map<Element, SectionId>();

    for (const link of NAV_LINKS) {
      const el = document.getElementById(link.id);
      if (el) {
        elements.set(link.id, el);
        elementToId.set(el, link.id);
      }
    }

    if (elements.size === 0) {
      return;
    }

    const intersecting = new Set<SectionId>();
    const sectionTops = new Map<SectionId, number>();
    let cachedDocHeight = document.documentElement.scrollHeight;
    let rafId: number | null = null;

    const refreshLayoutMetrics = () => {
      cachedDocHeight = document.documentElement.scrollHeight;
      const scrollY = window.scrollY;
      for (const [id, el] of elements.entries()) {
        sectionTops.set(id, el.getBoundingClientRect().top + scrollY);
      }
    };

    const commitHidden = (next: boolean) => {
      if (hiddenOnScrollRef.current !== next) {
        hiddenOnScrollRef.current = next;
        setHiddenOnScroll(next);
      }
    };

    const commitActiveSection = (next: SectionId | null) => {
      if (activeSectionRef.current !== next) {
        activeSectionRef.current = next;
        setActiveSection(next);
      }
    };

    const updateActive = () => {
      const scrollY = window.scrollY;
      const innerHeight = window.innerHeight;
      const firstPageThreshold = Math.max(420, innerHeight * 0.85);
      commitHidden(scrollY > firstPageThreshold);

      const atBottom =
        scrollY > 0 && innerHeight + scrollY >= cachedDocHeight - 4;

      if (atBottom && elements.has("contact")) {
        commitActiveSection("contact");
        return;
      }

      const triggerY = scrollY + innerHeight * 0.45;
      const workTop = sectionTops.get("work");
      if (workTop !== undefined && workTop > triggerY) {
        commitActiveSection(null);
        return;
      }

      let matched: SectionId | null = null;
      for (const link of NAV_LINKS) {
        if (intersecting.has(link.id)) {
          matched = link.id;
        }
      }

      if (matched !== null) {
        commitActiveSection(matched);
        return;
      }

      let lastPassed: SectionId | null = null;
      for (const link of NAV_LINKS) {
        const top = sectionTops.get(link.id);
        if (top !== undefined && top <= triggerY) {
          lastPassed = link.id;
        }
      }
      commitActiveSection(lastPassed);
    };

    const scheduleUpdate = () => {
      if (rafId !== null) {
        return;
      }
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updateActive();
      });
    };

    const handleResize = () => {
      refreshLayoutMetrics();
      scheduleUpdate();
    };

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(handleResize)
        : null;
    resizeObserver?.observe(document.documentElement);
    refreshLayoutMetrics();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = elementToId.get(entry.target);
          if (!id) continue;
          if (entry.isIntersecting) {
            intersecting.add(id);
          } else {
            intersecting.delete(id);
          }
        }
        scheduleUpdate();
      },
      { rootMargin: "-92px 0px -55% 0px", threshold: 0 }
    );

    for (const el of elements.values()) {
      observer.observe(el);
    }

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const inTopZone = e.clientY <= 84;
      if (hoverRevealRef.current !== inTopZone) {
        hoverRevealRef.current = inTopZone;
        setHoverReveal(inTopZone);
      }
    };

    const handlePointerLeave = () => {
      if (hoverRevealRef.current) {
        hoverRevealRef.current = false;
        setHoverReveal(false);
      }
    };

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", handlePointerLeave);
    scheduleUpdate();

    return () => {
      observer.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener("mouseleave", handlePointerLeave);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopyState("copied");
    } catch {
      setCopyState("fallback");
    }
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyState("idle");
      copyTimerRef.current = null;
    }, 3000);
  };

  const isHidden =
    hiddenOnScroll && !hoverReveal && !sheetOpen && !popoverOpen && !cvOpen;

  return (
    <header
      className={cn(
        "mast fixed top-0 left-0 right-0 z-40 mx-auto w-full border-b border-border/70 transition-[transform,opacity] duration-250 ease-out",
        "sm:top-3.5 sm:w-fit sm:max-w-[calc(100%-2rem)] sm:rounded-full sm:border sm:border-border/80 sm:px-2.5 sm:shadow-[0_8px_28px_-8px_rgba(32,30,27,0.16)] dark:sm:shadow-[0_10px_30px_-8px_rgba(0,0,0,0.55)]",
        "focus-within:pointer-events-auto focus-within:opacity-100 focus-within:translate-y-0!",
        "max-sm:pointer-events-auto! max-sm:opacity-100! max-sm:translate-y-0!",
        reducedMotion && "transition-none",
        isHidden && "pointer-events-none opacity-0"
      )}
      style={{
        transform: isHidden
          ? "translate3d(0, -140%, 0)"
          : "translate3d(0, 0, 0)",
        willChange: "transform, opacity",
        backfaceVisibility: "hidden",
      }}
    >
      <div className="site-header w-full! sm:gap-5">
        {/* Brand */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
          }}
          className="mr-2 inline-flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-full px-2 text-sm font-semibold tracking-tight text-foreground no-underline hover:text-primary sm:text-[15px] md:mr-0"
        >
          <span className="min-w-0">
            <Image
              src="/logo.png"
              alt=""
              width={28}
              height={28}
              priority
              aria-hidden="true"
              className="size-7 shrink-0 object-contain"
            />
            <span className="block! min-w-0 truncate">Shubarna</span>
          </span>
        </a>

        {/* Desktop navigation */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV_LINKS.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <a
                key={link.href}
                href={link.href}
                aria-current={isActive ? "location" : undefined}
                className={cn(
                  "relative inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium no-underline transition-colors hover:bg-surface-subtle",
                  isActive
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span>{link.label}</span>
                {isActive ? (
                  <motion.span
                    layoutId="nav-active-underline"
                    aria-hidden="true"
                    transition={getUiTransition(reducedMotion, "fast")}
                    className="pointer-events-none absolute inset-x-2.5 bottom-1.5 h-[2px] rounded-full bg-primary min-[901px]:inset-x-3.5"
                  />
                ) : null}
              </a>
            );
          })}
        </nav>

        {/* Actions: Theme toggle + Primary "Contact me" Popover + Mobile Sheet */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <ThemeToggle />

          <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
            <PopoverTrigger asChild>
              <Button
                ref={contactBtnRef}
                type="button"
                variant="default"
                size="sm"
                className="min-h-11 rounded-full px-3.5 text-sm font-medium sm:px-4"
                aria-expanded={popoverOpen}
              >
                <span>Contact me</span>
                <ChevronDown
                  data-icon="inline-end"
                  aria-hidden="true"
                  className={
                    popoverOpen
                      ? "rotate-180 transition-transform duration-150"
                      : "transition-transform duration-150"
                  }
                />
              </Button>
            </PopoverTrigger>

            <PopoverContent
              align="end"
              aria-label="Contact information and curriculum vitae"
              className="w-[min(46rem,calc(100vw-1.5rem))] max-h-[85dvh] overflow-y-auto rounded-[1.5rem] p-0"
            >
              <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                {/* Left Column: Curriculum Vitae Preview */}
                <div className="flex flex-col justify-between gap-4 p-6 sm:p-7">
                  <div>
                    <h2 className="m-0 text-xl font-semibold tracking-tight text-foreground">
                      Curriculum vitae
                    </h2>
                    <p className="mt-1.5 mb-0 text-sm leading-relaxed text-muted-foreground">
                      One page: experience, core work, education and skills.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setPopoverOpen(false);
                      setCvOpen(true);
                    }}
                    className="group relative mx-auto my-1 block w-[200px] cursor-pointer rounded-lg border-0 bg-transparent p-0 text-left transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:w-[216px]"
                    aria-label="Preview full curriculum vitae PDF"
                  >
                    {popoverOpen ? <CvThumbnail fileUrl={resume} /> : null}
                    <span className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-center gap-1.5 rounded-full bg-foreground/90 px-3 py-1.5 text-xs font-medium text-background opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                      <span>Preview full CV</span>
                    </span>
                  </button>

                  <div className="flex items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPopoverOpen(false);
                        setCvOpen(true);
                      }}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-3.5 text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
                    >
                      <span>Preview CV</span>
                    </button>
                    <a
                      href={resume}
                      download
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-transparent px-3.5 text-xs font-medium text-muted-foreground no-underline transition-colors hover:border-border-strong hover:text-foreground"
                    >
                      <Download className="size-3.5" aria-hidden="true" />
                      <span>Download PDF</span>
                    </a>
                  </div>
                </div>

                {/* Right Column: Say Hello / Direct Contact & Socials */}
                <div className="flex flex-col justify-between gap-5 p-6 sm:p-7">
                  <div className="flex flex-col gap-5">
                    {/* Header + Live Local Time */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="m-0 text-xl font-semibold tracking-tight text-foreground">
                          Say hello
                        </h2>
                        <p className="mt-1.5 mb-0 flex items-center gap-2 text-sm text-muted-foreground">
                          <span
                            aria-hidden="true"
                            className="size-2 shrink-0 rounded-full bg-[#2d8a5b] dark:bg-[#4ec986]"
                          />
                          <span>
                            {localTime
                              ? `${localTime} in ${SITE_CONFIG.location}`
                              : SITE_CONFIG.location}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPopoverOpen(false);
                        }}
                        aria-label="Close contact card"
                        className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground"
                      >
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </div>

                    {/* Email + Copy & Phone + Call */}
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <a
                          href={`mailto:${email}`}
                          className="min-w-0 truncate text-[15px] font-semibold text-foreground no-underline transition-colors hover:text-primary"
                        >
                          {email}
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            void handleCopyEmail();
                          }}
                          className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-surface-subtle/60 px-3.5 text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
                        >
                          {copyState === "copied" ? (
                            <Check className="size-3.5 text-[#2d8a5b] dark:text-[#4ec986]" aria-hidden="true" />
                          ) : (
                            <Copy className="size-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {copyState === "copied"
                              ? "Copied"
                              : copyState === "fallback"
                                ? "Select"
                                : "Copy"}
                          </span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <a
                          href={phoneHref}
                          className="min-w-0 truncate text-[15px] font-medium text-foreground no-underline transition-colors hover:text-primary"
                        >
                          {phone}
                        </a>
                        <a
                          href={phoneHref}
                          className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-subtle/60 px-4 text-xs font-medium text-foreground no-underline transition-colors hover:border-primary hover:text-primary"
                        >
                          Call
                        </a>
                      </div>
                    </div>

                    {/* Primary CTA */}
                    <a
                      href={`mailto:${email}`}
                      className="inline-flex min-h-11 w-full items-center justify-between rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground no-underline shadow-sm transition-opacity hover:opacity-92"
                    >
                      <span>Write a message</span>
                      <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
                    </a>

                    {/* Social Links */}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-border py-4">
                      <a
                        href={SOCIAL_LINKS.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground no-underline transition-colors hover:text-primary"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        >
                          <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                          <rect width="4" height="12" x="2" y="9" />
                          <circle cx="4" cy="4" r="2" />
                        </svg>
                        <span>LinkedIn</span>
                        <ArrowUpRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      </a>

                      <a
                        href={SOCIAL_LINKS.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground no-underline transition-colors hover:text-primary"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        >
                          <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
                          <path d="M9 18c-4.51 2-5-2-7-2" />
                        </svg>
                        <span>GitHub</span>
                        <ArrowUpRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      </a>
                    </div>
                  </div>

                  {/* Availability note */}
                  <p className="m-0 text-xs leading-relaxed text-muted-foreground">
                    <strong className="font-semibold text-foreground">Open to</strong>{" "}
                    DevOps and cloud security roles, Linux infrastructure, CI/CD
                    automation, and observability work.
                  </p>
                </div>
              </div>

              <span className="sr-only" aria-live="polite">
                {copyState === "copied"
                  ? `Copied ${email} to clipboard.`
                  : copyState === "fallback"
                    ? `Copy unavailable. Email address is ${email}.`
                    : ""}
              </span>
            </PopoverContent>
          </Popover>

          {/* Mobile navigation drawer */}
          <div className="md:hidden">
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Open navigation menu"
                  className="size-11 rounded-full"
                >
                  <Menu aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="right"
                className="w-72 bg-surface-elevated"
                onCloseAutoFocus={(event) => {
                  const targetHash = pendingNavTargetRef.current;
                  if (targetHash) {
                    event.preventDefault();
                    pendingNavTargetRef.current = null;
                    const targetEl = document.getElementById(targetHash.replace(/^#/, ""));
                    targetEl?.focus({ preventScroll: true });
                  }
                }}
              >
                <SheetHeader className="text-left">
                  <SheetTitle>{SITE_CONFIG.name}</SheetTitle>
                  <SheetDescription>{SITE_CONFIG.role}</SheetDescription>
                </SheetHeader>
                <nav
                  aria-label="Mobile navigation"
                  className="mt-6 flex flex-col gap-1 px-4"
                >
                  {NAV_LINKS.map((link) => {
                    const isActive = activeSection === link.id;
                    return (
                      <a
                        key={link.href}
                        href={link.href}
                        aria-current={isActive ? "location" : undefined}
                        onClick={() => {
                          pendingNavTargetRef.current = link.href;
                          setSheetOpen(false);
                        }}
                        className={cn(
                          "inline-flex min-h-12 items-center rounded-lg px-3 text-base no-underline transition-colors",
                          isActive
                            ? "bg-accent font-semibold text-accent-foreground"
                            : "font-medium text-foreground hover:bg-surface-subtle"
                        )}
                      >
                        {link.label}
                      </a>
                    );
                  })}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>

      {/* Controlled CvPreview dialog mounted outside Popover so closing Popover keeps Dialog alive */}
      <CvPreview
        open={cvOpen}
        onOpenChange={setCvOpen}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          contactBtnRef.current?.focus();
        }}
        hideTrigger
      />
    </header>
  );
}

