"use client";

import { useSyncExternalStore } from "react";

export type AvatarHandoffMode = "hero" | "companion";

const HERO_SELECTOR = "[data-hero-first-screen]";
const COARSE_POINTER_QUERY = "(pointer: coarse), (hover: none)";

const handoffListeners = new Set<() => void>();
let currentHandoffMode: AvatarHandoffMode = "hero";
let observer: IntersectionObserver | null = null;
let observedElement: Element | null = null;
let scrollRafId: number | null = null;
let deferredRafId: number | null = null;
let isSubscribed = false;

function computeModeFromElement(element: Element | null): AvatarHandoffMode {
  if (!element) {
    return "hero";
  }
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    return "hero";
  }
  return rect.bottom <= 0 ? "companion" : "hero";
}

function syncHeroPausedAttribute(mode: AvatarHandoffMode): void {
  if (typeof document === "undefined") {
    return;
  }
  const el = observedElement?.isConnected
    ? observedElement
    : document.querySelector(HERO_SELECTOR);
  if (!el) {
    return;
  }
  const paused = mode === "companion" || document.visibilityState === "hidden";
  el.setAttribute("data-hero-paused", paused ? "true" : "false");
}

function commitHandoffMode(next: AvatarHandoffMode): void {
  syncHeroPausedAttribute(next);
  if (currentHandoffMode === next) {
    return;
  }
  currentHandoffMode = next;
  for (const listener of handoffListeners) {
    listener();
  }
}

function ensureObservedElement(): Element | null {
  if (typeof document === "undefined") {
    return null;
  }
  if (observedElement?.isConnected) {
    return observedElement;
  }

  const target = document.querySelector(HERO_SELECTOR);
  if (observedElement && observer) {
    observer.unobserve(observedElement);
  }
  observedElement = target;

  if (target && observer) {
    observer.observe(target);
  }
  return target;
}

function evaluateHandoff(): void {
  const target = ensureObservedElement();
  commitHandoffMode(computeModeFromElement(target));
}

function scheduleScrollEvaluation(): void {
  if (scrollRafId !== null) {
    return;
  }
  scrollRafId = window.requestAnimationFrame(() => {
    scrollRafId = null;
    evaluateHandoff();
  });
}

function scheduleDeferredEvaluation(): void {
  evaluateHandoff();
  if (deferredRafId !== null) {
    window.cancelAnimationFrame(deferredRafId);
  }
  deferredRafId = window.requestAnimationFrame(() => {
    deferredRafId = null;
    evaluateHandoff();
  });
}

function startTracking(): void {
  if (isSubscribed || typeof window === "undefined") {
    return;
  }
  isSubscribed = true;

  if (typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === observedElement) {
            const next: AvatarHandoffMode =
              !entry.isIntersecting && entry.boundingClientRect.bottom <= 0
                ? "companion"
                : entry.boundingClientRect.bottom <= 0
                  ? "companion"
                  : "hero";
            commitHandoffMode(next);
            return;
          }
        }
        evaluateHandoff();
      },
      { threshold: [0, 0.0001] },
    );
  }

  // The observer already reports crossings of the hero boundary. Avoid
  // reading its layout on every scroll frame throughout the page.
  if (!observer) {
    window.addEventListener("scroll", scheduleScrollEvaluation, { passive: true });
  }
  window.addEventListener("resize", scheduleScrollEvaluation, { passive: true });
  window.addEventListener("hashchange", scheduleDeferredEvaluation);
  window.addEventListener("popstate", scheduleDeferredEvaluation);
  window.addEventListener("pageshow", scheduleDeferredEvaluation);

  scheduleDeferredEvaluation();
}

function stopTracking(): void {
  if (!isSubscribed || typeof window === "undefined") {
    return;
  }
  isSubscribed = false;

  if (observer) {
    observer.disconnect();
    observer = null;
  }
  observedElement = null;

  window.removeEventListener("scroll", scheduleScrollEvaluation);
  window.removeEventListener("resize", scheduleScrollEvaluation);
  window.removeEventListener("hashchange", scheduleDeferredEvaluation);
  window.removeEventListener("popstate", scheduleDeferredEvaluation);
  window.removeEventListener("pageshow", scheduleDeferredEvaluation);

  if (scrollRafId !== null) {
    window.cancelAnimationFrame(scrollRafId);
    scrollRafId = null;
  }
  if (deferredRafId !== null) {
    window.cancelAnimationFrame(deferredRafId);
    deferredRafId = null;
  }
}

function subscribeHandoff(onStoreChange: () => void): () => void {
  handoffListeners.add(onStoreChange);
  startTracking();
  evaluateHandoff();

  return () => {
    handoffListeners.delete(onStoreChange);
    if (handoffListeners.size === 0) {
      stopTracking();
    }
  };
}

function getHandoffSnapshot(): AvatarHandoffMode {
  return currentHandoffMode;
}

function getHandoffServerSnapshot(): AvatarHandoffMode {
  return "hero";
}

/**
 * Shared single source of truth tracking whether Shubarna's avatar lives
 * inside the opening hero scene or as the page-shell pointer companion.
 */
export function useAvatarHandoff(): AvatarHandoffMode {
  return useSyncExternalStore(
    subscribeHandoff,
    getHandoffSnapshot,
    getHandoffServerSnapshot,
  );
}

function subscribeCoarsePointer(onChange: () => void): () => void {
  const media = window.matchMedia(COARSE_POINTER_QUERY);
  media.addEventListener("change", onChange);
  return () => {
    media.removeEventListener("change", onChange);
  };
}

function getCoarsePointerSnapshot(): boolean {
  return window.matchMedia(COARSE_POINTER_QUERY).matches;
}

function getCoarsePointerServerSnapshot(): boolean {
  return false;
}

/**
 * Tracks whether the primary input pointer is coarse or lacks hover capability.
 */
export function useIsCoarsePointer(): boolean {
  return useSyncExternalStore(
    subscribeCoarsePointer,
    getCoarsePointerSnapshot,
    getCoarsePointerServerSnapshot,
  );
}
