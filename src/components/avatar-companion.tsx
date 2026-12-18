"use client";

import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import { useAvatarHandoff, useIsCoarsePointer } from "@/lib/avatar-handoff";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

const COMPANION_WIDTH = 52;
const COMPANION_HEIGHT = 56;
const OFFSET_X = 20;
const OFFSET_Y = 18;
const EDGE_MARGIN = 12;
const DAMPING_RATE = 14;
const OPACITY_RATE = 18;
const SCALE_HIDDEN = 0.82;
const SCALE_VISIBLE = 1;
const POSITION_EPSILON = 0.15;
const OPACITY_EPSILON = 0.005;
const SCALE_EPSILON = 0.002;

const IT_QUIPS = [
  "it's always DNS",
  "works on my machine",
  "no Friday deploys",
  "200 OK (for now)",
  "sudo !!",
  "have u tried reboot?",
  "checking logs...",
  "who pushed to main?",
] as const;

const OPEN_OVERLAY_SELECTOR =
  '[role="dialog"]:not([data-state="closed"]), [role="alertdialog"]:not([data-state="closed"]), [aria-modal="true"]:not([data-state="closed"]), dialog[open]';

const COMPANION_STATIC_STYLE: CSSProperties = {
  position: "fixed",
  top: 0,
  left: 0,
  zIndex: 35,
  width: COMPANION_WIDTH,
  height: COMPANION_HEIGHT,
  pointerEvents: "none",
  userSelect: "none",
  touchAction: "none",
  willChange: "transform, opacity",
  backfaceVisibility: "hidden",
};

function clampTarget(
  pointerX: number,
  pointerY: number,
  viewportWidth: number,
  viewportHeight: number,
): { x: number; y: number } {
  const maxX = Math.max(
    EDGE_MARGIN,
    viewportWidth - COMPANION_WIDTH - EDGE_MARGIN,
  );
  const maxY = Math.max(
    EDGE_MARGIN,
    viewportHeight - COMPANION_HEIGHT - EDGE_MARGIN,
  );
  return {
    x: Math.min(maxX, Math.max(EDGE_MARGIN, pointerX + OFFSET_X)),
    y: Math.min(maxY, Math.max(EDGE_MARGIN, pointerY + OFFSET_Y)),
  };
}

function hasOpenOverlay(): boolean {
  return document.querySelector(OPEN_OVERLAY_SELECTOR) !== null;
}

function subscribeNoop(): () => void {
  return () => {};
}

function getClientSnapshot(): boolean {
  return true;
}

function getServerSnapshot(): boolean {
  return false;
}

export function AvatarCompanion() {
  const isClient = useSyncExternalStore(
    subscribeNoop,
    getClientSnapshot,
    getServerSnapshot,
  );
  const reducedMotion = usePrefersReducedMotion();
  const coarsePointer = useIsCoarsePointer();
  const handoff = useAvatarHandoff();
  const isDisabled = !isClient || reducedMotion || coarsePointer;

  const companionRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const leftPupilRef = useRef<SVGCircleElement | null>(null);
  const rightPupilRef = useRef<SVGCircleElement | null>(null);
  const ledRef = useRef<SVGCircleElement | null>(null);
  const quipRef = useRef<HTMLSpanElement | null>(null);
  const handoffRef = useRef(handoff);
  const ensureLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    handoffRef.current = handoff;
    if (!isDisabled) {
      ensureLoopRef.current?.();
    }
  }, [handoff, isDisabled]);

  useEffect(() => {
    if (isDisabled) {
      ensureLoopRef.current = null;
      return;
    }

    const element = companionRef.current;
    if (!element) {
      return;
    }

    let viewportWidth = document.documentElement.clientWidth;
    let viewportHeight = document.documentElement.clientHeight;
    let pointerX = 0;
    let pointerY = 0;
    let hasPointer = false;
    let pointerInside = true;
    let windowFocused = true;
    let docHidden = document.visibilityState === "hidden";
    let dialogOpen = hasOpenOverlay();

    let currentX = EDGE_MARGIN;
    let currentY = EDGE_MARGIN;
    let currentOpacity = 0;
    let currentScale = SCALE_HIDDEN;
    let bobPhase = 0;
    let tiltDeg = 0;
    let pupilX = 0;
    let pupilY = 0;
    let quipIndex = 0;
    let wasFast = false;
    let rafId: number | null = null;
    let lastFrameTime = 0;

    const applyVisualState = () => {
      element.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0) scale(${currentScale.toFixed(4)})`;
      element.style.opacity = currentOpacity.toFixed(4);

      if (bodyRef.current) {
        const bobY = Math.sin(bobPhase) * 2.5;
        bodyRef.current.style.transform = `translate3d(0, ${bobY.toFixed(2)}px, 0) rotate(${tiltDeg.toFixed(2)}deg)`;
      }
      if (leftPupilRef.current && rightPupilRef.current) {
        const tx = `translate(${pupilX.toFixed(2)}px, ${pupilY.toFixed(2)}px)`;
        leftPupilRef.current.style.transform = tx;
        rightPupilRef.current.style.transform = tx;
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastFrameTime = 0;
    };

    const isCompanionActive = () =>
      handoffRef.current === "companion" &&
      hasPointer &&
      pointerInside &&
      windowFocused &&
      !docHidden &&
      !dialogOpen;

    const tick = (now: number) => {
      const dt =
        lastFrameTime === 0
          ? 1 / 60
          : Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      const shouldShow = isCompanionActive();
      const target = clampTarget(
        pointerX,
        pointerY,
        viewportWidth,
        viewportHeight,
      );

      if (shouldShow && currentOpacity < 0.01) {
        currentX = target.x;
        currentY = target.y;
      }

      const posAlpha = 1 - Math.exp(-DAMPING_RATE * dt);
      const visAlpha = 1 - Math.exp(-OPACITY_RATE * dt);

      const prevX = currentX;
      const prevY = currentY;
      currentX += (target.x - currentX) * posAlpha;
      currentY += (target.y - currentY) * posAlpha;

      const dx = currentX - prevX;
      const dy = currentY - prevY;
      const speed = Math.hypot(dx, dy);

      // Expressive tracking eyes look toward the cursor / movement vector
      const lookX = Math.max(-2.4, Math.min(2.4, (pointerX - currentX) * 0.05));
      const lookY = Math.max(-2.0, Math.min(2.0, (pointerY - currentY) * 0.05));
      pupilX += (lookX - pupilX) * Math.min(1, dt * 18);
      pupilY += (lookY - pupilY) * Math.min(1, dt * 18);

      const targetTilt = Math.max(-10, Math.min(10, dx * 0.85));
      tiltDeg += (targetTilt - tiltDeg) * Math.min(1, dt * 14);

      if (speed > 0.35) {
        bobPhase += dt * 14;
      } else {
        bobPhase = 0;
      }

      // Funny panic LED & rotating IT quip when zooming across screen
      const isFast = speed > 14;
      if (isFast !== wasFast) {
        wasFast = isFast;
        if (ledRef.current) {
          ledRef.current.setAttribute("fill", isFast ? "#c9411b" : "#3f8d65");
        }
        if (quipRef.current) {
          if (isFast) {
            quipRef.current.textContent = "502?! WAIT!";
          } else {
            quipIndex = (quipIndex + 1) % IT_QUIPS.length;
            quipRef.current.textContent = IT_QUIPS[quipIndex] ?? "200 OK";
          }
        }
      }

      const targetOpacity = shouldShow ? 1 : 0;
      const targetScale = shouldShow ? SCALE_VISIBLE : SCALE_HIDDEN;
      currentOpacity += (targetOpacity - currentOpacity) * visAlpha;
      currentScale += (targetScale - currentScale) * visAlpha;

      const posSettled =
        !shouldShow ||
        (Math.abs(target.x - currentX) < POSITION_EPSILON &&
          Math.abs(target.y - currentY) < POSITION_EPSILON &&
          Math.abs(tiltDeg) < 0.15);
      const visSettled =
        Math.abs(targetOpacity - currentOpacity) < OPACITY_EPSILON &&
        Math.abs(targetScale - currentScale) < SCALE_EPSILON;

      if (posSettled && visSettled) {
        if (shouldShow) {
          currentX = target.x;
          currentY = target.y;
        }
        tiltDeg = 0;
        bobPhase = 0;
        currentOpacity = targetOpacity;
        currentScale = targetScale;
        applyVisualState();
        rafId = null;
        lastFrameTime = 0;
        return;
      }

      applyVisualState();
      rafId = window.requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (docHidden) {
        return;
      }
      if (rafId === null) {
        lastFrameTime = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    ensureLoopRef.current = ensureLoop;
    applyVisualState();

    const updatePointer = (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        return;
      }
      pointerX = event.clientX;
      pointerY = event.clientY;
      hasPointer = true;
      pointerInside = true;
      if (event.type === "pointerdown") {
        windowFocused = true;
      }
      ensureLoop();
    };

    const handleMouseLeave = () => {
      pointerInside = false;
      ensureLoop();
    };

    const handleWindowBlur = () => {
      windowFocused = false;
      ensureLoop();
    };

    const handleWindowFocus = () => {
      windowFocused = true;
      ensureLoop();
    };

    const handleVisibilityChange = () => {
      docHidden = document.visibilityState === "hidden";
      if (docHidden) {
        stopLoop();
        currentOpacity = 0;
        currentScale = SCALE_HIDDEN;
        applyVisualState();
        return;
      }
      ensureLoop();
    };

    const handleResize = () => {
      viewportWidth = document.documentElement.clientWidth;
      viewportHeight = document.documentElement.clientHeight;
      ensureLoop();
    };

    const mutationObserver = new MutationObserver(() => {
      const nextDialogOpen = hasOpenOverlay();
      if (nextDialogOpen !== dialogOpen) {
        dialogOpen = nextDialogOpen;
        ensureLoop();
      }
    });

    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-state", "role", "aria-modal", "open"],
    });

    window.addEventListener("pointermove", updatePointer, { passive: true });
    window.addEventListener("pointerdown", updatePointer, { passive: true });
    document.documentElement.addEventListener("pointerenter", updatePointer, {
      passive: true,
    });
    document.documentElement.addEventListener("mouseleave", handleMouseLeave);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("focus", handleWindowFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("resize", handleResize, { passive: true });

    ensureLoop();

    return () => {
      ensureLoopRef.current = null;
      stopLoop();
      mutationObserver.disconnect();
      window.removeEventListener("pointermove", updatePointer);
      window.removeEventListener("pointerdown", updatePointer);
      document.documentElement.removeEventListener(
        "pointerenter",
        updatePointer,
      );
      document.documentElement.removeEventListener(
        "mouseleave",
        handleMouseLeave,
      );
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("focus", handleWindowFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("resize", handleResize);
    };
  }, [isDisabled]);

  if (isDisabled) {
    return null;
  }

  return (
    <div
      ref={companionRef}
      data-avatar-companion
      data-handoff={handoff}
      aria-hidden="true"
      style={COMPANION_STATIC_STYLE}
      className="flex flex-col items-center opacity-0"
    >
      {/* Tiny funny IT server-buddy with live tracking eyes */}
      <div
        ref={bodyRef}
        className="relative flex size-10 items-center justify-center"
        style={{ willChange: "transform" }}
      >
        <svg viewBox="0 0 44 44" className="size-10 overflow-visible">
          {/* Tiny antenna */}
          <line
            x1="22"
            y1="8"
            x2="22"
            y2="3"
            stroke="var(--border-strong)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle ref={ledRef} cx="22" cy="3" r="2.6" fill="#3f8d65" />
          {/* Matte clay server body */}
          <rect
            x="5"
            y="8"
            width="34"
            height="28"
            rx="9"
            fill="var(--card)"
            stroke="var(--border-strong)"
            strokeWidth="1.6"
          />
          {/* Visor screen */}
          <rect
            x="9"
            y="12"
            width="26"
            height="14"
            rx="5"
            fill="var(--foreground)"
          />
          {/* Expressive googly eyes tracking cursor */}
          <circle cx="17" cy="19" r="3.6" fill="#ffffff" />
          <circle cx="27" cy="19" r="3.6" fill="#ffffff" />
          <circle
            ref={leftPupilRef}
            cx="17"
            cy="19"
            r="1.7"
            fill="#18181b"
          />
          <circle
            ref={rightPupilRef}
            cx="27"
            cy="19"
            r="1.7"
            fill="#18181b"
          />
          {/* Rack vent grill smile */}
          <line
            x1="15"
            y1="31"
            x2="29"
            y2="31"
            stroke="var(--primary)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Tiny funny IT status pill */}
      <span
        ref={quipRef}
        className="mt-0.5 whitespace-nowrap rounded-full border border-border-strong bg-card/95 px-2 py-0.5 font-mono text-[9.5px] font-semibold leading-none text-foreground shadow-xs"
      >
        it&apos;s always DNS
      </span>
    </div>
  );
}
