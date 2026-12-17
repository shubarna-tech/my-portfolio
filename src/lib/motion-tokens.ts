export const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export const MOTION_DURATION = {
  fast: 0.16,
  base: 0.24,
  diagram: 0.36,
} as const;

export type MotionEase = typeof EASE_OUT;
export type MotionDurationKey = keyof typeof MOTION_DURATION;

export interface InstantTransition {
  readonly duration: 0;
}

export interface EasedTransition {
  readonly duration: number;
  readonly ease: MotionEase;
}

export type MotionTransition = InstantTransition | EasedTransition;

const INSTANT_TRANSITION: InstantTransition = { duration: 0 };

/**
 * Shared transition for SVG illustration reveals and structural state changes.
 */
export function getIllustrationTransition(
  reducedMotion: boolean,
): MotionTransition {
  if (reducedMotion) {
    return INSTANT_TRANSITION;
  }
  return { duration: 0.28, ease: EASE_OUT };
}

/**
 * Shared transition for interactive SVG path highlights and stroke tracing.
 */
export function getPathTransition(reducedMotion: boolean): MotionTransition {
  if (reducedMotion) {
    return INSTANT_TRANSITION;
  }
  return { duration: 0.38, ease: EASE_OUT };
}

/**
 * Shared transition for UI indicators, tabs, and disclosure switches.
 */
export function getUiTransition(
  reducedMotion: boolean,
  speed: MotionDurationKey = "fast",
): MotionTransition {
  if (reducedMotion) {
    return INSTANT_TRANSITION;
  }
  return { duration: MOTION_DURATION[speed], ease: EASE_OUT };
}
