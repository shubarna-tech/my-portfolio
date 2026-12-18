import { useTransform, type MotionValue } from "motion/react";

import { CLOSING_ENTER_START } from "./sequence";

export function smoothstep(t: number): number {
  const clamped = Math.min(Math.max(t, 0), 1);
  return clamped * clamped * (3 - 2 * clamped);
}

/**
 * Pure piecewise smoothstep interpolator using Motion function transformers so
 * opacity, transform, and WebGL track the exact same scrollYProgress curve
 * without WAAPI ViewTimeline global EffectTiming.easing desync.
 */
export function interpolatePiecewise(
  value: number,
  stops: readonly number[],
  outputs: readonly number[],
): number {
  if (stops.length === 0 || outputs.length === 0) return 0;
  const firstOut = outputs[0] ?? 0;
  if (stops.length === 1 || value <= (stops[0] ?? 0)) return firstOut;
  const lastIndex = Math.min(stops.length, outputs.length) - 1;
  const lastStop = stops[lastIndex] ?? 0;
  if (value >= lastStop) return outputs[lastIndex] ?? firstOut;

  for (let i = 0; i < lastIndex; i++) {
    const startStop = stops[i] ?? 0;
    const endStop = stops[i + 1] ?? startStop;
    if (value <= endStop) {
      const startOut = outputs[i] ?? firstOut;
      const endOut = outputs[i + 1] ?? startOut;
      const span = endStop - startStop;
      if (span <= 0) return endOut;
      const t = smoothstep((value - startStop) / span);
      return startOut + (endOut - startOut) * t;
    }
  }

  return outputs[lastIndex] ?? firstOut;
}

// Both the title and visual use the same half-open interval. A scroll can
// stop at any fraction, so two layers must never be readable at once.
export function useOpeningTravel(
  time: MotionValue<number>,
  exitStart: number,
  exitEnd: number,
) {
  const cut = (exitStart + exitEnd) / 2;
  const opacity = useTransform(time, (v) => (v < cut ? 1 : 0));
  const y = useTransform(time, (v) =>
    interpolatePiecewise(v, [exitStart, cut], [0, -6]),
  );
  return { y, opacity };
}

export function useCardTravel(
  time: MotionValue<number>,
  enterStart: number,
  enterEnd: number,
  exitStart: number,
  exitEnd: number,
) {
  const from = (enterStart + enterEnd) / 2;
  const last = exitEnd === CLOSING_ENTER_START;
  const until = last ? exitEnd : (exitStart + exitEnd) / 2;
  const stops = [from, enterEnd, exitStart, until] as const;
  const y = useTransform(time, (v) =>
    interpolatePiecewise(v, stops, [6, 0, 0, -6]),
  );
  const opacity = useTransform(time, (v) => {
    if (v < from || v >= until) return 0;
    return last ? interpolatePiecewise(v, [exitStart, until], [1, 0]) : 1;
  });

  return { y, opacity };
}

/**
 * Scroll-linked entrance, hold, and exit for the closing statement beat.
 */
export function useClosingTravel(
  time: MotionValue<number>,
  enterStart: number,
  enterEnd: number,
  exitStart: number,
  exitEnd: number,
) {
  const stops = [enterStart, enterEnd, exitStart, exitEnd] as const;
  const opacity = useTransform(time, (v) =>
    interpolatePiecewise(v, stops, [0, 1, 1, 0]),
  );
  const y = useTransform(time, (v) =>
    interpolatePiecewise(v, stops, [14, 0, 0, -18]),
  );

  return { opacity, y };
}

/**
 * Scroll-linked entrance and final resting hold for the closing signature.
 */
export function useSignatureTravel(
  time: MotionValue<number>,
  enterStart: number,
  enterEnd: number,
) {
  const stops = [enterStart, enterEnd] as const;
  const opacity = useTransform(time, (v) =>
    interpolatePiecewise(v, stops, [0, 1]),
  );
  const y = useTransform(time, (v) =>
    interpolatePiecewise(v, stops, [18, 0]),
  );

  return { opacity, y };
}
