"use client";

import { useEffect, useState } from "react";
import { Network, Server, ShieldCheck } from "lucide-react";
import { EXPANDABLE_STORIES } from "@/data/work";
import {
  CaseIllustrationInteractive,
  CaseIllustrationPreview,
} from "@/components/case-illustrations";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";

const STORY_ICONS = new Map([
  ["gated-gitlab-cicd-dotnet", ShieldCheck],
  ["aws-iac-iam-security", Server],
  ["network-security-platform-services", Network],
]);

function StoryTriggerCopy({
  story,
  isFeatured,
}: {
  readonly story: (typeof EXPANDABLE_STORIES)[number];
  readonly isFeatured: boolean;
}) {
  const Icon = STORY_ICONS.get(story.id);

  return (
    <span
      className={cn(
        "flex min-w-0 flex-col",
        isFeatured ? "gap-2.5 lg:col-span-5" : "gap-2"
      )}
    >
      <span className="flex flex-wrap items-center gap-2">
        {Icon && (
          <span
            className="case-story-icon size-9! flex-none! rounded-lg!"
            aria-hidden="true"
          >
            <Icon size={18} strokeWidth={1.75} />
          </span>
        )}
        <span className="case-story-domain">{story.domain}</span>
      </span>
      <span
        className={cn(
          "font-semibold leading-snug text-balance text-foreground",
          isFeatured ? "text-xl sm:text-2xl" : "text-lg sm:text-xl"
        )}
      >
        {story.title}
      </span>
      <span
        className={cn(
          "leading-relaxed text-pretty text-muted-foreground",
          isFeatured ? "text-sm sm:text-base" : "text-sm"
        )}
      >
        {story.impact}
      </span>
      <span className="mt-1 flex flex-wrap gap-1.5">
        {story.tools.map((tool) => (
          <span key={tool} className="work-skill-tag">
            {tool}
          </span>
        ))}
      </span>
    </span>
  );
}

export function WorkStories() {
  const [openId, setOpenId] = useState<string>("");

  useEffect(() => {
    let rafId1 = 0;
    let rafId2 = 0;
    let settleTimer = 0;

    const clearPendingScroll = () => {
      window.cancelAnimationFrame(rafId1);
      window.cancelAnimationFrame(rafId2);
      window.clearTimeout(settleTimer);
    };

    const alignTarget = (storyId: string) => {
      const target = document.getElementById(storyId);
      if (!target) return;
      // The browser may already be scrolling to the fragment. Avoid starting
      // another animated trip through the intro on Back or Forward.
      const scrollBehavior: ScrollBehavior = "instant";

      rafId1 = window.requestAnimationFrame(() => {
        rafId2 = window.requestAnimationFrame(() => {
          if (window.location.hash.replace(/^#/, "") !== storyId) return;
          target.scrollIntoView({ behavior: scrollBehavior, block: "start" });

          settleTimer = window.setTimeout(() => {
            if (window.location.hash.replace(/^#/, "") !== storyId) return;
            const header =
              document.querySelector("header.mast") ??
              document.querySelector("header");
            const headerBottom = header
              ? header.getBoundingClientRect().bottom
              : 0;
            const rect = target.getBoundingClientRect();
            if (
              rect.top < headerBottom ||
              rect.top > window.innerHeight * 0.75
            ) {
              target.scrollIntoView({
                behavior: scrollBehavior,
                block: "start",
              });
            }
          }, 260);
        });
      });
    };

    const syncFromHash = () => {
      clearPendingScroll();
      const hash = window.location.hash.replace(/^#/, "");
      const match = EXPANDABLE_STORIES.find((story) => story.id === hash);
      setOpenId(match ? match.id : "");
      if (match) {
        alignTarget(match.id);
      }
    };

    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener("popstate", syncFromHash);
    return () => {
      clearPendingScroll();
      window.removeEventListener("hashchange", syncFromHash);
      window.removeEventListener("popstate", syncFromHash);
    };
  }, []);

  const handleValueChange = (nextValue: string) => {
    setOpenId(nextValue);
    if (nextValue) {
      window.history.replaceState(null, "", `#${nextValue}`);
      return;
    }

    const currentHash = window.location.hash.replace(/^#/, "");
    if (EXPANDABLE_STORIES.some((story) => story.id === currentHash)) {
      window.history.replaceState(null, "", "#work");
    }
  };

  return (
    <div className="case-files" aria-labelledby="case-files-title">
      <div className="content-width py-0!">
        <div className="case-files-band flex flex-col gap-8 sm:gap-10">
          <div className="max-w-2xl">
            <p className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider text-accent-foreground">
              Production scope
            </p>
            <h2 id="case-files-title" className="m-0 text-balance">
              More from <em>production.</em>
            </h2>
            <p className="prose-measure mt-4 mb-0 text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
              I build release pipelines, manage cloud access and troubleshoot
              outages. Here’s how I handle each part of that work.
            </p>
          </div>

          <Accordion
            type="single"
            collapsible
            value={openId}
            onValueChange={handleValueChange}
            className="grid! w-full grid-cols-1 items-start gap-6 lg:grid-cols-2"
          >
            {EXPANDABLE_STORIES.map((story, index) => {
              const isFeatured = index === 0;

              return (
                <AccordionItem
                  key={story.id}
                  value={story.id}
                  id={story.id}
                  className={cn(
                    "case-story scroll-mt-24 rounded-2xl! border! border-border! bg-card/90 shadow-sm transition-[border-color,box-shadow,transform,background-color] duration-200 ease-out hover:border-primary/60! hover:shadow-md motion-safe:data-[state=closed]:hover:-translate-y-0.5 focus-within:border-primary/60! data-[state=open]:border-primary/55! data-[state=open]:shadow-md",
                    isFeatured && "lg:col-span-2"
                  )}
                >
                  <AccordionTrigger className="case-story-trigger w-full cursor-pointer items-start! gap-4! rounded-2xl! border-0! p-4! hover:no-underline! focus-visible:outline-offset-[-3px]! group-hover/accordion-trigger:**:data-[slot=accordion-trigger-icon]:text-primary sm:p-6!">
                    {isFeatured ? (
                      <span className="grid min-w-0 flex-1 grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center lg:gap-7">
                        <StoryTriggerCopy story={story} isFeatured />
                        <span className="min-w-0 lg:col-span-7" aria-hidden="true">
                          <CaseIllustrationPreview storyId={story.id} />
                        </span>
                      </span>
                    ) : (
                      <span className="flex min-w-0 flex-1 flex-col gap-4">
                        <span className="min-w-0" aria-hidden="true">
                          <CaseIllustrationPreview storyId={story.id} />
                        </span>
                        <StoryTriggerCopy story={story} isFeatured={false} />
                      </span>
                    )}
                  </AccordionTrigger>

                  <AccordionContent className="case-story-details h-auto mx-0! px-4! pt-5! pb-6! sm:px-6! sm:pt-6! sm:pb-7!">
                    <div
                      className={cn(
                        "grid gap-6",
                        isFeatured && "lg:grid-cols-12 lg:items-start lg:gap-8"
                      )}
                    >
                      <div className={cn(isFeatured && "lg:col-span-7")}>
                        <CaseIllustrationInteractive storyId={story.id} />
                      </div>

                      <div
                        className={cn(
                          "grid gap-5",
                          isFeatured && "lg:col-span-5"
                        )}
                      >
                        <div>
                          <h4 className="case-story-domain m-0 mb-2">
                            Implementation
                          </h4>
                          <p className="prose-measure m-0 text-base leading-relaxed text-pretty text-foreground">
                            {story.story}
                          </p>
                        </div>
                        <div>
                          <h4 className="case-story-domain m-0 mb-2">
                            Operations
                          </h4>
                          <p className="prose-measure m-0 text-base leading-relaxed text-pretty text-foreground">
                            {story.result}
                          </p>
                        </div>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        </div>
      </div>
    </div>
  );
}
