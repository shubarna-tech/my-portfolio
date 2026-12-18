"use client";

import { useEffect, useRef, useState } from "react";
import { FileText } from "lucide-react";
import type { RenderTask } from "pdfjs-dist";

interface CvThumbnailProps {
  fileUrl: string;
}

export default function CvThumbnail({ fileUrl }: CvThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const controller = new AbortController();
    const isAborted = (): boolean => controller.signal.aborted;
    let destroyLoadingTask: (() => Promise<void>) | null = null;
    let renderTask: RenderTask | null = null;

    async function renderThumb() {
      setStatus("loading");
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const loadingTask = pdfjs.getDocument({ url: fileUrl });
        destroyLoadingTask = () => loadingTask.destroy();
        const doc = await loadingTask.promise;
        if (isAborted()) {
          await loadingTask.destroy();
          return;
        }

        const page = await doc.getPage(1);
        if (isAborted()) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const targetCssWidth = 236;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const scale = (targetCssWidth * dpr) / baseViewport.width;
        const viewport = page.getViewport({ scale });

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        renderTask = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });
        await renderTask.promise;
        if (!isAborted()) {
          setStatus("ready");
        }
      } catch {
        if (!isAborted()) {
          setStatus("error");
        }
      }
    }

    void renderThumb();

    return () => {
      controller.abort();
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore cancellation errors
        }
      }
      if (destroyLoadingTask) {
        void destroyLoadingTask();
      }
    };
  }, [fileUrl]);

  return (
    <div className="relative aspect-[210/297] w-full overflow-hidden rounded-lg border border-black/10 bg-white shadow-[0_12px_32px_-8px_rgba(0,0,0,0.18)] dark:border-white/15">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={
          status === "ready"
            ? "block h-full w-full object-contain transition-opacity duration-200"
            : "block h-full w-full opacity-0"
        }
      />

      {status === "loading" ? (
        <div
          aria-hidden="true"
          className="absolute inset-0 flex flex-col gap-2.5 bg-white p-4"
        >
          <div className="mx-auto h-3 w-24 animate-pulse rounded bg-neutral-200" />
          <div className="mx-auto h-2 w-32 animate-pulse rounded bg-neutral-100" />
          <div className="mt-2 h-2 w-full animate-pulse rounded bg-neutral-200" />
          <div className="h-2 w-5/6 animate-pulse rounded bg-neutral-100" />
          <div className="h-2 w-4/5 animate-pulse rounded bg-neutral-100" />
          <div className="mt-3 h-2 w-20 animate-pulse rounded bg-neutral-200" />
          <div className="h-2 w-full animate-pulse rounded bg-neutral-100" />
          <div className="h-2 w-11/12 animate-pulse rounded bg-neutral-100" />
        </div>
      ) : null}

      {status === "error" ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white p-4 text-center text-xs text-neutral-600">
          <FileText className="size-6 text-neutral-400" aria-hidden="true" />
          <span>One-page A4 CV</span>
        </div>
      ) : null}
    </div>
  );
}
