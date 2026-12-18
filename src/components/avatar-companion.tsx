"use client";

import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import Image from "next/image";
import { useAvatarHandoff, useIsCoarsePointer } from "@/lib/avatar-handoff";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

const COMPANION_WIDTH = 44;
const COMPANION_HEIGHT = 82;
const OFFSET_X = 18;
const OFFSET_Y = 18;
const EDGE_MARGIN = 12;
const DAMPING_RATE = 14;
const OPACITY_RATE = 18;
const SCALE_HIDDEN = 0.84;
const SCALE_VISIBLE = 1;
const POSITION_EPSILON = 0.15;
const OPACITY_EPSILON = 0.005;
const SCALE_EPSILON = 0.002;
const WALK_SPEED_THRESHOLD = 0.35;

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
  const spriteRef = useRef<HTMLDivElement | null>(null);
  const walkImgRef = useRef<HTMLImageElement | null>(null);
  const fixImgRef = useRef<HTMLImageElement | null>(null);
  const shadowRef = useRef<HTMLSpanElement | null>(null);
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
    let facingSign = -1; // -1 faces right (avatar-walk naturally faces left)
    let walkPhase = 0;
    let walkBlend = 0;
    let rafId: number | null = null;
    let lastFrameTime = 0;

    const applyVisualState = () => {
      element.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0) scale(${currentScale.toFixed(4)})`;
      element.style.opacity = currentOpacity.toFixed(4);

      const sprite = spriteRef.current;
      if (sprite) {
        const bobY = -Math.abs(Math.sin(walkPhase)) * 4.5 * walkBlend;
        const tiltDeg = Math.sin(walkPhase) * 4.5 * walkBlend;
        sprite.style.transform = `translate3d(0, ${bobY.toFixed(2)}px, 0) scaleX(${String(facingSign)}) rotate(${tiltDeg.toFixed(2)}deg)`;
      }
      if (walkImgRef.current && fixImgRef.current) {
        // These are different silhouettes. Crossfading produces a double
        // image whenever the pointer changes speed.
        const walking = walkBlend >= 0.5;
        walkImgRef.current.style.opacity = walking ? "1" : "0";
        fixImgRef.current.style.opacity = walking ? "0" : "1";
      }
      if (shadowRef.current) {
        const shadowScale = 1 - Math.abs(Math.sin(walkPhase)) * 0.2 * walkBlend;
        shadowRef.current.style.transform = `scaleX(${shadowScale.toFixed(3)})`;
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

      // Snap position before revealing from parked/hidden state so it never flies in from (0, 0).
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

      if (Math.abs(dx) > 0.25) {
        facingSign = dx > 0 ? -1 : 1;
      }

      const isWalking = shouldShow && speed > WALK_SPEED_THRESHOLD;
      if (isWalking) {
        walkPhase += dt * Math.min(20, 12 + speed * 0.35);
      }
      const targetWalkBlend = isWalking ? 1 : 0;
      walkBlend += (targetWalkBlend - walkBlend) * Math.min(1, dt * 10);

      const targetOpacity = shouldShow ? 1 : 0;
      const targetScale = shouldShow ? SCALE_VISIBLE : SCALE_HIDDEN;
      currentOpacity += (targetOpacity - currentOpacity) * visAlpha;
      currentScale += (targetScale - currentScale) * visAlpha;

      const posSettled =
        !shouldShow ||
        (Math.abs(target.x - currentX) < POSITION_EPSILON &&
          Math.abs(target.y - currentY) < POSITION_EPSILON &&
          walkBlend < 0.01);
      const visSettled =
        Math.abs(targetOpacity - currentOpacity) < OPACITY_EPSILON &&
        Math.abs(targetScale - currentScale) < SCALE_EPSILON;

      if (posSettled && visSettled) {
        if (shouldShow) {
          currentX = target.x;
          currentY = target.y;
        }
        walkBlend = 0;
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
      if (docHidden || (!isCompanionActive() && currentOpacity === 0)) {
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
      className="flex flex-col items-center justify-end opacity-0"
    >
      <div
        ref={spriteRef}
        className="relative h-[76px] w-[40px]"
        style={{ willChange: "transform", transformOrigin: "50% 94%" }}
      >
        <Image
          ref={walkImgRef}
          src="/avatar-walk.png"
          alt=""
          width={122}
          height={320}
          draggable={false}
          style={{ opacity: 0 }}
          className="absolute inset-0 h-full w-full select-none object-contain object-bottom"
        />
        <Image
          ref={fixImgRef}
          src="/avatar-fix.png"
          alt=""
          width={156}
          height={320}
          draggable={false}
          style={{ opacity: 1 }}
          className="absolute inset-0 h-full w-full select-none object-contain object-bottom"
        />
      </div>
      <span
        ref={shadowRef}
        className="-mt-1 h-1.5 w-7 rounded-full"
        style={{
          willChange: "transform",
          background:
            "radial-gradient(ellipse at center, rgba(24, 20, 16, 0.32) 0%, rgba(24, 20, 16, 0) 72%)",
        }}
      />
    </div>
  );
}
