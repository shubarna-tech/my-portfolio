"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { TESTIMONIALS } from "@/data/portfolio";

export function TestimonialsSection() {
  const [index, setIndex] = useState(0);

  if (TESTIMONIALS.length === 0) {
    return null;
  }

  const current = TESTIMONIALS[index] ?? TESTIMONIALS[0];
  if (!current) {
    return null;
  }

  return (
    <section
      id="testimonials"
      aria-labelledby="testimonials-heading"
      className="bg-surface-subtle py-24 sm:py-28"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="testimonials-heading" className="section-title text-foreground">
            Colleagues on working together
          </h2>
          {TESTIMONIALS.length > 1 ? (
            <button
              type="button"
              onClick={() => {
                setIndex((prev) => (prev + 1) % TESTIMONIALS.length);
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border-strong bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-subtle"
            >
              <span>Next quote</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <figure className="m-0 max-w-3xl">
          <blockquote className="m-0 text-2xl font-medium leading-snug tracking-tight text-foreground sm:text-3xl">
            “{current.quote}”
          </blockquote>
          <figcaption className="mt-6 flex flex-col gap-0.5 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{current.author}</span>
            <span>
              {current.role} · {current.relationship}
            </span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
