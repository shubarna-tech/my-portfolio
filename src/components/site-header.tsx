"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Mail,
  MapPin,
  Menu,
} from "lucide-react";
import { SITE_CONFIG, email, resume } from "@/data/portfolio";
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

const NAV_LINKS = [
  { id: "work", href: "#work", label: "Work" },
  { id: "about", href: "#about", label: "About" },
  { id: "toolkit", href: "#toolkit", label: "Toolkit" },
  { id: "play", href: "#play", label: "Play" },
  { id: "contact", href: "#contact", label: "Contact" },
] as const;

type SectionId = (typeof NAV_LINKS)[number]["id"];

export function SiteHeader() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [cvOpen, setCvOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId | null>(null);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "fallback">("idle");
  const reducedMotion = usePrefersReducedMotion();
  const contactBtnRef = useRef<HTMLButtonElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const pendingNavTargetRef = useRef<string | null>(null);
  const hiddenOnScrollRef = useRef(false);
  const activeSectionRef = useRef<SectionId | null>(null);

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
    let rafId: number | null = null;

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
      const isDesktop = window.innerWidth >= 640;
      commitHidden(isDesktop && window.scrollY < 110);

      const doc = document.documentElement;
      const atBottom =
        window.scrollY > 0 &&
        window.innerHeight + window.scrollY >= doc.scrollHeight - 4;

      if (atBottom && elements.has("contact")) {
        commitActiveSection("contact");
        return;
      }

      const triggerY = window.innerHeight * 0.45;
      const workEl = elements.get("work");
      if (workEl && workEl.getBoundingClientRect().top > triggerY) {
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
        const el = elements.get(link.id);
        if (el && el.getBoundingClientRect().top <= triggerY) {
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

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    scheduleUpdate();

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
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

  const isHidden = hiddenOnScroll && !sheetOpen && !popoverOpen && !cvOpen;

  return (
    <header
      className={cn(
        "mast fixed top-0 left-0 right-0 z-40 mx-auto w-full border-b border-border/70 transition-[transform,opacity] duration-250 ease-out",
        "sm:top-3.5 sm:w-fit sm:max-w-[calc(100%-2rem)] sm:rounded-full sm:border sm:border-border/80 sm:px-2.5 sm:shadow-[0_8px_28px_-8px_rgba(32,30,27,0.16)] dark:sm:shadow-[0_10px_30px_-8px_rgba(0,0,0,0.55)]",
        "focus-within:pointer-events-auto focus-within:opacity-100 focus-within:translate-y-0!",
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

            <PopoverContent align="end" aria-label="Contact information and resume">
              <div className="flex flex-col gap-4">
                {/* Identity header */}
                <div className="flex flex-col gap-1 border-b border-border pb-3.5">
                  <p className="m-0 text-sm font-semibold text-foreground">
                    {SITE_CONFIG.name}
                  </p>
                  <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>
                      {SITE_CONFIG.role} · {SITE_CONFIG.location}
                    </span>
                  </p>
                </div>

                {/* Contact block */}
                <div className="flex flex-col gap-2">
                  <span className="font-mono text-xs text-muted-foreground">
                    Direct email
                  </span>
                  <a
                    href={`mailto:${email}`}
                    className="inline-flex min-h-10 items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-3 py-2 text-sm font-medium text-foreground no-underline transition-colors hover:border-primary hover:text-primary"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Mail className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="truncate">{email}</span>
                    </span>
                    <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
                  </a>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void handleCopyEmail();
                    }}
                    className="min-h-10 w-full justify-center rounded-xl"
                  >
                    {copyState === "copied" ? (
                      <Check data-icon="inline-start" aria-hidden="true" />
                    ) : (
                      <Copy data-icon="inline-start" aria-hidden="true" />
                    )}
                    <span>
                      {copyState === "copied"
                        ? "Email copied"
                        : copyState === "fallback"
                          ? "Copy unavailable — select email above"
                          : "Copy email"}
                    </span>
                  </Button>
                </div>

                {/* Resume block */}
                <div className="flex flex-col gap-2 border-t border-border pt-3.5">
                  <span className="font-mono text-xs text-muted-foreground">
                    Resume (A4 PDF)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      className="min-h-10 rounded-xl"
                      onClick={() => {
                        setPopoverOpen(false);
                        setCvOpen(true);
                      }}
                    >
                      <FileText data-icon="inline-start" aria-hidden="true" />
                      <span>Preview CV</span>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="min-h-10 rounded-xl"
                    >
                      <a href={resume} download>
                        <Download data-icon="inline-start" aria-hidden="true" />
                        <span>Download</span>
                      </a>
                    </Button>
                  </div>
                </div>

                <span className="sr-only" aria-live="polite">
                  {copyState === "copied"
                    ? `Copied ${email} to clipboard.`
                    : copyState === "fallback"
                      ? `Copy unavailable. Email address is ${email}.`
                      : ""}
                </span>
              </div>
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

