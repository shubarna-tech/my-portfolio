"use client";

import { useState, useSyncExternalStore } from "react";
import { Activity, ArrowUpRight, Box, ChevronRight, Cloud, GitPullRequest, ShieldCheck, Terminal } from "lucide-react";
import { motion } from "motion/react";
import { Tabs as TabsPrimitive } from "radix-ui";
import { TOOLKIT_TASKS, type ToolkitTask } from "@/data/portfolio";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { ToolkitIllustration } from "@/components/toolkit-illustrations";
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";

const QUESTIONS: Record<ToolkitTask["id"], string> = {
  cloud: "Where does the service run?",
  cicd: "What should stop a release?",
  containers: "How does the app get packaged?",
  monitoring: "Is it the app or the host?",
  security: "Who can reach the service?",
  automation: "What can run without me?",
};

const ICONS = {
  cloud: Cloud,
  cicd: GitPullRequest,
  containers: Box,
  monitoring: Activity,
  security: ShieldCheck,
  automation: Terminal,
};

const DESKTOP_MQ = "(min-width: 768px)";
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

function subscribeDesktop(onChange: () => void) {
  const mql = window.matchMedia(DESKTOP_MQ);
  mql.addEventListener("change", onChange);
  return () => {
    mql.removeEventListener("change", onChange);
  };
}

function getDesktopSnapshot() {
  return window.matchMedia(DESKTOP_MQ).matches;
}

function getServerDesktopSnapshot() {
  return true;
}

function isToolkitId(value: string): value is ToolkitTask["id"] {
  return value in QUESTIONS;
}

function ToolkitProse({
  task,
  index,
  reducedMotion,
}: {
  task: ToolkitTask;
  index: number;
  reducedMotion: boolean;
}) {
  const indexLabel = String(index + 1).padStart(2, "0");

  return (
    <div className="flex flex-col justify-between gap-5">
      <ToolkitIllustration taskId={task.id} reducedMotion={reducedMotion} />

      <div className="flex flex-col gap-3.5">
        <p className="m-0 mb-0! font-mono text-xs font-semibold uppercase tracking-wider text-accent-foreground">
          {indexLabel} · {task.shortLabel}
        </p>
        <h3 className="m-0 text-2xl font-semibold leading-tight tracking-tight text-balance text-foreground lg:text-[1.875rem]">
          {task.decision}
        </h3>
        <p className="prose-measure m-0 mb-0! max-w-[64ch] text-base leading-relaxed text-pretty text-muted-foreground sm:text-[1.0625rem]">
          {task.detail}
        </p>
      </div>

      <div className="mt-1 flex flex-col gap-5 border-t border-border pt-5">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Tools in this workflow
          </span>
          <ul
            aria-label={`${task.shortLabel} tools`}
            className="m-0 flex list-none flex-wrap items-baseline gap-x-2.5 gap-y-1 p-0 font-mono text-sm text-foreground"
          >
            {task.tools.map((tool, toolIndex) => (
              <li key={tool} className="inline-flex items-baseline gap-2.5">
                {toolIndex > 0 ? (
                  <span aria-hidden="true" className="text-muted-foreground/60 select-none">
                    ·
                  </span>
                ) : null}
                <span>{tool}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <a
            href={`#${task.caseId}`}
            onClick={() => {
              const targetHash = `#${task.caseId}`;
              if (window.location.hash === targetHash) {
                window.dispatchEvent(new HashChangeEvent("hashchange"));
                document.getElementById(task.caseId)?.scrollIntoView({
                  behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                    ? "auto"
                    : "smooth",
                  block: "start",
                });
              }
            }}
            className="group/link relative z-10 inline-flex h-auto min-h-11 max-w-full items-center gap-2 rounded-full border border-border-strong bg-background px-5 py-2.5 text-left text-sm font-semibold whitespace-normal text-foreground no-underline! transition-colors hover:border-primary hover:text-primary! focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span>{task.caseLabel}</span>
            <ArrowUpRight
              className="size-4 shrink-0 text-primary transition-transform duration-150 ease-out group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5"
              aria-hidden="true"
            />
          </a>
        </div>
      </div>
    </div>
  );
}

export function ToolkitSection() {
  const isDesktop = useSyncExternalStore(
    subscribeDesktop,
    getDesktopSnapshot,
    getServerDesktopSnapshot
  );
  const reducedMotion = usePrefersReducedMotion();
  const [activeId, setActiveId] = useState<string>("cicd");
  const [hasSwitched, setHasSwitched] = useState(false);
  const desktopValue = isToolkitId(activeId) ? activeId : "cicd";

  return (
    <section id="toolkit" aria-labelledby="toolkit-heading" tabIndex={-1} className="scroll-mt-24 outline-none">
      <div className="content-width">
        <h2 id="toolkit-heading" className="m-0 text-balance">
          My <em>toolkit.</em>
        </h2>
        <p className="prose-measure mt-3 mb-0 text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
          Choose a production question to see how I decide and which tools I use.
        </p>
        <div className="mt-6 lg:mt-8">
          {isDesktop ? (
            <TabsPrimitive.Root
              data-slot="tabs"
              orientation="vertical"
              data-orientation="vertical"
              value={desktopValue}
              onValueChange={(next) => {
                if (isToolkitId(next)) {
                  setHasSwitched(true);
                  setActiveId(next);
                }
              }}
              className="group/tabs grid items-start gap-6 md:grid-cols-12 lg:gap-10"
            >
              <TabsList
                aria-label="Production readiness questions"
                className="flex h-auto w-full min-w-0 flex-col items-stretch gap-1.5 rounded-none bg-transparent p-0 md:col-span-5"
              >
                {TOOLKIT_TASKS.map((task) => {
                  const Icon = ICONS[task.id];
                  const isActive = desktopValue === task.id;
                  return (
                    <TabsTrigger
                      key={task.id}
                      value={task.id}
                      className={cn(
                        "group/trigger relative h-auto min-h-14 w-full flex-none items-center justify-start gap-3 rounded-xl border-0 bg-transparent px-4 py-3 text-left whitespace-normal text-foreground shadow-none transition-colors duration-150 ease-out after:hidden",
                        "hover:bg-surface-elevated/80 hover:text-foreground",
                        "focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        "data-active:bg-transparent data-active:text-foreground data-active:shadow-none dark:text-foreground dark:hover:bg-surface-elevated/80 dark:hover:text-foreground dark:data-active:border-transparent dark:data-active:bg-transparent"
                      )}
                    >
                      {isActive ? (
                        <motion.span
                          layoutId="toolkit-active-indicator"
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl bg-accent ring-1 ring-primary/50"
                          transition={
                            reducedMotion
                              ? { duration: 0 }
                              : { type: "spring", duration: 0.35, bounce: 0 }
                          }
                        >
                          <span className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-primary" />
                        </motion.span>
                      ) : null}
                      <Icon
                        aria-hidden="true"
                        className={cn(
                          "relative z-10 size-5 shrink-0 transition-colors",
                          isActive ? "text-primary" : "text-muted-foreground group-hover/trigger:text-foreground"
                        )}
                      />
                      <span
                        className={cn(
                          "relative z-10 min-w-0 flex-1 text-base leading-snug whitespace-normal",
                          isActive ? "font-semibold text-foreground" : "font-medium"
                        )}
                      >
                        {QUESTIONS[task.id]}
                      </span>
                      <ChevronRight
                        aria-hidden="true"
                        className={cn(
                          "relative z-10 ml-auto size-4 shrink-0 transition-transform duration-150",
                          isActive
                            ? "translate-x-0 text-primary opacity-100"
                            : "-translate-x-1 text-muted-foreground opacity-0 group-hover/trigger:translate-x-0 group-hover/trigger:opacity-60"
                        )}
                      />
                    </TabsTrigger>
                  );
                })}
              </TabsList>

              <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-border bg-surface-elevated p-6 md:col-span-7 lg:p-9">
                {TOOLKIT_TASKS.map((task, index) => (
                  <TabsContent
                    key={task.id}
                    value={task.id}
                    className="mt-0 rounded-2xl focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {desktopValue === task.id ? (
                      <motion.div
                        key={task.id}
                        initial={!hasSwitched || reducedMotion ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: reducedMotion ? 0 : 0.18, ease: EASE_OUT }}
                      >
                        <ToolkitProse task={task} index={index} reducedMotion={reducedMotion} />
                      </motion.div>
                    ) : null}
                  </TabsContent>
                ))}
              </div>
            </TabsPrimitive.Root>
          ) : (
            <Accordion
              type="single"
              collapsible
              value={activeId}
              onValueChange={setActiveId}
              className="border-t border-border"
            >
              {TOOLKIT_TASKS.map((task, index) => (
                <AccordionItem
                  key={task.id}
                  value={task.id}
                  className="border-b border-border"
                >
                  <AccordionTrigger className="min-h-14 items-center gap-3 py-4 text-left text-base font-semibold text-foreground hover:no-underline focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                    <span className="flex items-baseline gap-3">
                      <span className="w-6 shrink-0 font-mono text-xs font-normal tabular-nums text-primary">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span>{QUESTIONS[task.id]}</span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="h-auto pb-6 pt-1">
                    <ToolkitProse task={task} index={index} reducedMotion={reducedMotion} />
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          )}
        </div>
      </div>
    </section>
  );
}
