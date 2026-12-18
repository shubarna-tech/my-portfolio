"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cubicBezier } from "motion";
import type { MotionValue } from "motion/react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EASE_IN_OUT, EASE_OUT } from "./sequence";
import styles from "./player.module.css";

const glide = cubicBezier(...EASE_IN_OUT);
const enter = cubicBezier(...EASE_OUT);
const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const ramp = (time: number, start: number, duration: number) => clamp((time - start) / duration);
const lerp = THREE.MathUtils.lerp;

const ACTIVE_SCROLL_LIMIT = 0.245;
const EPSILON = 1e-4;

function texture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) paint(ctx);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

function label(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, size: number, color = "#18274a", bold = false) {
  ctx.font = `${bold ? "700" : "500"} ${String(size)}px Arial, sans-serif`;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function createArtwork() {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff7ed, 0xa48069, 2.05));
  const key = new THREE.DirectionalLight(0xfffbf1, 3);
  key.position.set(-3, 6, 7);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffbc94, 2.15);
  rim.position.set(4, -1, -3);
  scene.add(rim);

  const deploymentModule = new THREE.Group();
  scene.add(deploymentModule);
  const enamel = new THREE.MeshPhysicalMaterial({ color: 0xa9442b, metalness: 0.12, roughness: 0.25, clearcoat: 0.8 });
  const acrylic = new THREE.MeshPhysicalMaterial({ color: 0xdf8d68, metalness: 0.07, roughness: 0.3, clearcoat: 0.8 });
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xf9efe0, roughness: 0.38 });
  const tray = new THREE.Mesh(new RoundedBoxGeometry(2.55, 0.26, 1.72, 4, 0.11), enamel);
  const inset = new THREE.Mesh(new RoundedBoxGeometry(2.32, 0.14, 1.49, 4, 0.066), acrylic);
  inset.position.y = 0.14;
  deploymentModule.add(tray, inset);

  const front = new THREE.Mesh(new RoundedBoxGeometry(2.55, 0.46, 0.22, 4, 0.10), enamel);
  front.position.set(0, 0.26, 0.76);
  const back = front.clone();
  back.position.z = -0.76;
  deploymentModule.add(front, back);
  const wallGeometry = new RoundedBoxGeometry(0.23, 0.43, 1.5, 4, 0.1);
  for (const side of [-1, 1]) {
    const edge = new THREE.Mesh(wallGeometry, enamel);
    edge.position.set(1.16 * side, 0.25, 0);
    deploymentModule.add(edge);
  }

  const receipt = new THREE.Group();
  const tile = new THREE.Mesh(new RoundedBoxGeometry(1.92, 1.24, 0.2, 4, 0.095), ceramic);
  const backing = new THREE.Mesh(new RoundedBoxGeometry(1.91, 1.23, 0.12, 4, 0.055), acrylic);
  backing.position.set(0.08, -0.08, -0.18);
  backing.rotation.z = 0;
  receipt.add(backing, tile);
  deploymentModule.add(receipt);

  const decal = texture(1280, 810, (ctx) => {
    ctx.scale(2, 2);
    round(ctx, 0, 0, 640, 405, 38, "#fff9f1");
    round(ctx, 47, 51, 544, 66, 22, "#f0dfcf");
    round(ctx, 69, 70, 30, 30, 9, "#a6412c");
    label(ctx, "INCIDENT LOG", 116, 94, 33, "#6b2d20", true);
    round(ctx, 47, 161, 120, 120, 31, "#f4e0d1");
    round(ctx, 77, 195, 61, 52, 13, "#a6412c");
    for (const y of [196, 215, 234]) {
      round(ctx, 78, y, 59, 11, 6, "#fff7ed");
    }
    label(ctx, "Trace the fault", 207, 215, 48, "#291e19", true);
    label(ctx, "Review the evidence", 209, 257, 31, "#544031");
    round(ctx, 46, 323, 547, 3, 1.5, "#eadbce");
  });
  const print = new THREE.Mesh(
    new THREE.PlaneGeometry(1.83, 1.16),
    new THREE.MeshBasicMaterial({ map: decal, transparent: true, depthWrite: false, toneMapped: false }),
  );
  print.position.z = 0.105;
  receipt.add(print);

  const shadowMap = texture(256, 256, (ctx) => {
    const glow = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
    glow.addColorStop(0, "#79473355");
    glow.addColorStop(0.52, "#975d4330");
    glow.addColorStop(1, "#975d4300");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 256, 256);
  });
  const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.9), shadowMaterial);
  shadow.position.set(0, -1.5, -0.7);
  scene.add(shadow);

  return { scene, deploymentModule, receipt, shadow, shadowMaterial, textures: [decal, shadowMap] };
}

export default function IntroScene({
  time,
  pointerX,
  pointerY,
  fallback,
}: {
  time: MotionValue<number>;
  pointerX?: MotionValue<number> | undefined;
  pointerY?: MotionValue<number> | undefined;
  fallback: ReactNode;
}) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    element.dataset.webgl = "fallback";
    const canvas = document.createElement("canvas");
    let renderer: THREE.WebGLRenderer;
    try {
      const context = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      });
      if (!context) return;
      renderer = new THREE.WebGLRenderer({
        canvas,
        context,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      });
    } catch {
      return;
    }

    const { scene, deploymentModule, receipt, shadow, shadowMaterial, textures } = createArtwork();
    const camera = new THREE.PerspectiveCamera(37, 16 / 9, 0.1, 60);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const hostElement = element;
    hostElement.append(renderer.domElement);
    hostElement.dataset.webgl = "ready";

    let isIntersecting = true;
    let isPageVisible = document.visibilityState !== "hidden";
    let isContextLost = false;
    let frame: number | null = null;
    let lastWidth = 0;
    let lastHeight = 0;
    let lastDpr = 0;
    let lastRenderedTime = Number.NaN;
    let lastRenderedPx = Number.NaN;
    let lastRenderedPy = Number.NaN;
    let needsRender = true;

    function canRender() {
      return isIntersecting && isPageVisible && !isContextLost && time.get() <= ACTIVE_SCROLL_LIMIT;
    }

    function draw(force = false) {
      if (!canRender()) return;
      const elapsed = time.get();
      const px = pointerX ? pointerX.get() : 0;
      const py = pointerY ? pointerY.get() : 0;

      if (
        !force &&
        !needsRender &&
        Math.abs(elapsed - lastRenderedTime) <= EPSILON &&
        Math.abs(px - lastRenderedPx) <= EPSILON &&
        Math.abs(py - lastRenderedPy) <= EPSILON
      ) {
        return;
      }

      needsRender = false;
      lastRenderedTime = elapsed;
      lastRenderedPx = px;
      lastRenderedPy = py;

      const openLift = enter(ramp(elapsed, 0, 0.14));
      const tuck = glide(ramp(elapsed, 0.185, 0.055));

      deploymentModule.visible = true;
      shadow.visible = true;
      deploymentModule.position.set(0, -0.46, 0);
      deploymentModule.scale.setScalar(1);
      deploymentModule.rotation.set(
        lerp(0.2, 0.24, openLift) - py * 0.14,
        lerp(-0.22, -0.1, openLift) + px * 0.22,
        lerp(-0.08, -0.05, openLift),
      );

      const receiptY = Math.min(0.84, lerp(lerp(0.62, 0.84, openLift), 0.36, tuck));
      receipt.position.set(
        0.08 * (1 - tuck),
        receiptY,
        lerp(0.02, -0.1, openLift) * (1 - tuck),
      );
      receipt.rotation.set(
        lerp(lerp(-0.42, -0.2, openLift), -Math.PI / 2, tuck),
        lerp(0.05, 0.09, openLift) * (1 - tuck),
        lerp(0.04, 0.07, openLift) * (1 - tuck),
      );
      shadowMaterial.opacity = 0.85 * (1 - tuck * 0.35);

      const baseZ = 8.4;
      const cameraZ =
        camera.aspect < 0.9
          ? baseZ * (0.9 / Math.max(camera.aspect, 0.35))
          : baseZ;
      camera.position.set(0, 0, cameraZ);
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    }

    function scheduleDraw() {
      if (!canRender()) {
        if (frame !== null) {
          window.cancelAnimationFrame(frame);
          frame = null;
        }
        return;
      }
      if (frame !== null) return;
      frame = window.requestAnimationFrame(() => {
        frame = null;
        draw();
      });
    }

    function resize() {
      const { clientWidth: width, clientHeight: height } = hostElement;
      if (!width || !height) return;
      const isMobile =
        width < 768 || window.matchMedia("(pointer: coarse)").matches;
      const dprCap = isMobile ? 1.5 : 2;
      const pixelBudget = Math.sqrt(3_000_000 / (width * height));
      const targetDpr = Math.max(
        1,
        Math.min(window.devicePixelRatio, dprCap, pixelBudget),
      );
      const roundedDpr = Math.round(targetDpr * 100) / 100;

      if (
        width === lastWidth &&
        height === lastHeight &&
        roundedDpr === lastDpr
      ) {
        return;
      }

      lastWidth = width;
      lastHeight = height;
      lastDpr = roundedDpr;

      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(roundedDpr);
      renderer.setSize(width, height, false);
      needsRender = true;
      draw(true);
    }

    function handleVisibilityChange() {
      isPageVisible = document.visibilityState !== "hidden";
      if (isPageVisible) {
        scheduleDraw();
      } else if (frame !== null) {
        window.cancelAnimationFrame(frame);
        frame = null;
      }
    }

    function handleContextLost(event: Event) {
      event.preventDefault();
      isContextLost = true;
      if (frame !== null) {
        window.cancelAnimationFrame(frame);
        frame = null;
      }
      hostElement.dataset.webgl = "fallback";
    }

    function handleContextRestored() {
      isContextLost = false;
      needsRender = true;
      hostElement.dataset.webgl = "ready";
      scheduleDraw();
    }

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(element);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isIntersecting = entry.isIntersecting;
        if (isIntersecting) {
          scheduleDraw();
        } else if (frame !== null) {
          window.cancelAnimationFrame(frame);
          frame = null;
        }
      },
      { threshold: 0 },
    );
    intersectionObserver.observe(element);

    document.addEventListener("visibilitychange", handleVisibilityChange);
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost);
    renderer.domElement.addEventListener("webglcontextrestored", handleContextRestored);

    const unsubscribeTime = time.on("change", scheduleDraw);
    const unsubscribePointerX = pointerX?.on("change", scheduleDraw);
    const unsubscribePointerY = pointerY?.on("change", scheduleDraw);
    resize();

    return () => {
      unsubscribeTime();
      unsubscribePointerX?.();
      unsubscribePointerY?.();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", handleContextRestored);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      if (frame !== null) window.cancelAnimationFrame(frame);
      const disposables = new Set<{ dispose(): void }>();
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const geometry: unknown = object.geometry;
        if (geometry instanceof THREE.BufferGeometry) {
          disposables.add(geometry);
        }
        const meshMaterials: unknown[] = Array.isArray(object.material)
          ? object.material
          : [object.material];
        meshMaterials.forEach((material) => {
          if (material instanceof THREE.Material) {
            disposables.add(material);
          }
        });
      });
      disposables.forEach((resource) => {
        resource.dispose();
      });
      textures.forEach((map) => {
        map.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
      delete element.dataset.webgl;
    };
  }, [time, pointerX, pointerY]);

  return (
    <div className="intro-scene" ref={host} aria-hidden="true">
      <div className={styles.trayFallback}>{fallback}</div>
    </div>
  );
}
