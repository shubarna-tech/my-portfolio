"use client";

import { ArrowUp, Download } from "lucide-react";
import { SITE_CONFIG, resume } from "@/data/portfolio";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export function SiteFooter() {
  return (
    <footer className="bg-surface-subtle/85!">
      <div className="content-width py-0!">
        <Separator />
        <div className="flex flex-col items-start justify-between gap-4 py-7 sm:flex-row sm:items-center">
          <p className="m-0 text-sm text-muted-foreground sm:text-[0.9375rem]">
            <span className="font-medium text-foreground">{SITE_CONFIG.name}</span>
            {" · "}
            {SITE_CONFIG.role}
            {" · "}
            {SITE_CONFIG.location}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="min-h-11 gap-1.5 rounded-full px-3.5 text-sm font-medium text-foreground hover:bg-background/70 hover:text-primary"
            >
              <a href={resume} download>
                <Download className="size-4" aria-hidden="true" />
                <span>Download CV</span>
              </a>
            </Button>

            <Separator orientation="vertical" className="hidden h-4 sm:block" />

            <Button
              asChild
              variant="ghost"
              size="sm"
              className="min-h-11 gap-1.5 rounded-full px-3.5 text-sm font-medium text-muted-foreground hover:bg-background/70 hover:text-foreground"
            >
              <a
                href="#top"
                onClick={(event) => {
                  event.preventDefault();
                  const reduced = window.matchMedia(
                    "(prefers-reduced-motion: reduce)"
                  ).matches;
                  window.scrollTo({
                    top: 0,
                    behavior: reduced ? "auto" : "smooth",
                  });
                }}
              >
                <span>Back to top</span>
                <ArrowUp className="size-4" aria-hidden="true" />
              </a>
            </Button>
          </div>
        </div>
      </div>
    </footer>
  );
}
