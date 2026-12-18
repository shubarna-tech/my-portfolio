"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, Phone } from "lucide-react";
import {
  SITE_CONFIG,
  SOCIAL_LINKS,
  email,
  phone,
  phoneHref,
} from "@/data/portfolio";
import { Button } from "@/components/ui/button";
import { CvPreview } from "@/components/cv-preview";

export function ContactSection() {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "fallback">("idle");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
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
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopyState("idle");
      timerRef.current = null;
    }, 3000);
  };

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      tabIndex={-1}
      className="scroll-mt-24 border-t border-border bg-surface-subtle/85 py-16 outline-none sm:py-20"
    >
      <div className="content-width py-0! grid grid-cols-1 items-end gap-8 min-[900px]:grid-cols-12">
        <div className="min-[900px]:col-span-6">
          <p className="m-0 mb-3 inline-flex items-center gap-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-accent-foreground">
            <span aria-hidden="true" className="h-0.5 w-6 bg-primary" />
            <span>Get in touch</span>
          </p>
          <h2
            id="contact-heading"
            className="m-0 text-[clamp(2.25rem,4vw,3.75rem)] font-[680] leading-[1.08] tracking-[-0.055em] text-balance text-foreground"
          >
            Let’s <em>talk.</em>
          </h2>
          <p className="mt-4 mb-0 max-w-[44ch] text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
            {SITE_CONFIG.contactInvitation}
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-4 min-[900px]:col-span-5 min-[900px]:col-start-8">
          <div className="flex flex-col gap-2 min-w-0 max-w-full">
            <a
              href={`mailto:${email}`}
              className="inline-flex min-h-11 max-w-full items-center gap-2 text-[clamp(1rem,4.5vw,1.375rem)] font-semibold text-foreground underline decoration-border-strong underline-offset-6 transition-colors duration-150 hover:text-primary hover:decoration-primary"
            >
              <span className="min-w-0 [overflow-wrap:anywhere]">{email}</span>
              <ArrowUpRight className="size-5 shrink-0 text-primary" aria-hidden="true" />
            </a>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-muted-foreground">
              <a
                href={phoneHref}
                className="inline-flex min-h-9 items-center gap-1.5 text-foreground no-underline transition-colors hover:text-primary"
              >
                <Phone className="size-4 text-primary" aria-hidden="true" />
                <span>{phone}</span>
              </a>
              <a
                href={SOCIAL_LINKS.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1 text-foreground no-underline transition-colors hover:text-primary"
              >
                <span>LinkedIn</span>
                <ArrowUpRight className="size-3.5 text-primary" aria-hidden="true" />
              </a>
              <a
                href={SOCIAL_LINKS.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1 text-foreground no-underline transition-colors hover:text-primary"
              >
                <span>GitHub</span>
                <ArrowUpRight className="size-3.5 text-primary" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <CvPreview
              triggerLabel="Preview CV"
              triggerVariant="default"
              triggerSize="lg"
              className="round-action min-h-11"
            />
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="round-action secondary-action min-h-11"
              onClick={() => {
                void handleCopyEmail();
              }}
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
                    ? "Select address above"
                    : "Copy email"}
              </span>
            </Button>
          </div>

          <span className="sr-only" aria-live="polite">
            {copyState === "copied"
              ? `Copied ${email} to clipboard.`
              : copyState === "fallback"
                ? `Clipboard access unavailable. Email address is ${email}.`
                : ""}
          </span>
        </div>
      </div>
    </section>
  );
}
