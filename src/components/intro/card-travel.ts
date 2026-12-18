import { useTransform, type MotionValue } from "motion/react";

export const HEADLINE_OUT_DURATION = 0.02;
export const HEADLINE_IN_OFFSET = 0.024;
export const CARD_OUT_DURATION = 0.022;
export const CARD_IN_OFFSET = 0.024;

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

/**
 * Scroll-linked vertical entrance, hold, and exit for the opening 3D tray slot.
 * Visible immediately at p = 0 with zero horizontal sweep.
 */
export function useOpeningTravel(
  time: MotionValue<number>,
  exitStart: number,
  exitEnd: number,
) {
  const outEnd = Math.min(exitEnd, exitStart + CARD_OUT_DURATION);
  const stops = [0, exitStart, outEnd] as const;
  const y = useTransform(time, (v) => interpolatePiecewise(v, stops, [0, 0, -24]));
  const scale = useTransform(time, (v) =>
    interpolatePiecewise(v, stops, [1, 1, 0.97]),
  );
  const opacity = useTransform(time, (v) =>
    interpolatePiecewise(v, stops, [1, 1, 0]),
  );

  return { y, scale, opacity };
}

/**
 * Staggered scroll-linked vertical entrance, hold, and exit for incident cards
 * (Beats 1-4) so outgoing ([end, end + 0.022]) and incoming ([enterStart + 0.024, start])
 * cards never overlap mid-handoff.
 */
export function useCardTravel(
  time: MotionValue<number>,
  enterStart: number,
  enterEnd: number,
  exitStart: number,
  exitEnd: number,
) {
  const inStart = Math.min(enterEnd, enterStart + CARD_IN_OFFSET);
  const outEnd = Math.min(exitEnd, exitStart + CARD_OUT_DURATION);
  const stops = [inStart, enterEnd, exitStart, outEnd] as const;
  const y = useTransform(time, (v) =>
    interpolatePiecewise(v, stops, [18, 0, 0, -18]),
  );
  const scale = useTransform(time, (v) =>
    interpolatePiecewise(v, stops, [0.975, 1, 1, 0.975]),
  );
  const opacity = useTransform(time, (v) =>
    interpolatePiecewise(v, stops, [0, 1, 1, 0]),
  );

  return { y, scale, opacity };
}

/**
 * Staggered outgoing headline fade for the Opening beat ([T0, T0 + 0.020]).
 */
export function useOpeningHeadlineTravel(
  time: MotionValue<number>,
  exitStart: number,
) {
  const outEnd = exitStart + HEADLINE_OUT_DURATION;
  const stops = [0, exitStart, outEnd] as const;
  const opacity = useTransform(time, (v) =>
    interpolatePiecewise(v, stops, [1, 1, 0]),
  );
  const y = useTransform(time, (v) =>
    interpolatePiecewise(v, stops, [0, 0, -14]),
  );

  return { opacity, y };
}

/**
 * Staggered headline swap for Beats 1-4 so outgoing ([T0, T0 + 0.020]) and
 * incoming ([T0 + 0.024, T1]) headlines never overlap.
 */
export function useBeatHeadlineTravel(
  time: MotionValue<number>,
  enterStart: number,
  enterEnd: number,
  exitStart: number,
) {
  const inStart = enterStart + HEADLINE_IN_OFFSET;
  const outEnd = exitStart + HEADLINE_OUT_DURATION;
  const stops = [inStart, enterEnd, exitStart, outEnd] as const;
  const opacity = useTransform(time, (v) =>
    interpolatePiecewise(v, stops, [0, 1, 1, 0]),
  );
  const y = useTransform(time, (v) =>
    interpolatePiecewise(v, stops, [14, 0, 0, -14]),
  );

  return { opacity, y };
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
