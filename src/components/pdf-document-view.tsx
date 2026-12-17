"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, AlertCircle } from "lucide-react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

interface PdfDocumentViewProps {
  fileUrl: string;
  zoomMode: "fit" | "custom";
  zoomFactor: number;
  onEffectiveScaleChange?: (scale: number) => void;
}

interface TextSpanItem {
  str: string;
  left: number;
  top: number;
  fontSize: number;
  scaleX: number;
}

interface LinkAnnotationItem {
  id: string;
  url: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

interface RenderedPage {
  pageNumber: number;
  width: number;
  height: number;
  textSpans: TextSpanItem[];
  links: LinkAnnotationItem[];
}

interface LoadedPdfBundle {
  pdf: PDFDocumentProxy;
  util: typeof import("pdfjs-dist").Util;
}

export default function PdfDocumentView({
  fileUrl,
  zoomMode,
  zoomFactor,
  onEffectiveScaleChange,
}: PdfDocumentViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRefs = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const renderTasksRef = useRef<RenderTask[]>([]);
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [loadedBundle, setLoadedBundle] = useState<LoadedPdfBundle | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [pages, setPages] = useState<RenderedPage[]>([]);

  // Measure available viewport width minus horizontal padding (32px)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const next = Math.max(240, Math.floor(el.clientWidth - 32));
      setContainerWidth(next);
    };
    update();

    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  // Effect 1: Load PDF.js worker and document ONCE per dialog lifetime / fileUrl
  useEffect(() => {
    const controller = new AbortController();
    const isAborted = (): boolean => controller.signal.aborted;
    let destroyTask: (() => Promise<void>) | null = null;

    async function loadDocumentOnce() {
      setStatus("loading");
      setErrorMessage("");
      setLoadedBundle(null);

      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const loadingTask = pdfjs.getDocument({
          url: fileUrl,
          useSystemFonts: true,
        });
        destroyTask = async () => {
          await loadingTask.destroy();
        };

        const pdf = await loadingTask.promise;
        if (isAborted()) {
          await loadingTask.destroy();
          return;
        }

        setLoadedBundle({ pdf, util: pdfjs.Util });
      } catch (err: unknown) {
        if (isAborted()) return;
        setStatus("error");
        setErrorMessage(
          err instanceof Error && err.message
            ? "The inline PDF preview could not be rendered in this browser."
            : "The inline PDF preview could not be rendered."
        );
      }
    }

    void loadDocumentOnce();

    return () => {
      controller.abort();
      if (destroyTask) {
        void destroyTask();
      }
    };
  }, [fileUrl]);

  // Effect 2: Paint pages at the current width/zoom without reloading the PDF or flashing blank
  useEffect(() => {
    if (!loadedBundle || containerWidth <= 0) return;

    const controller = new AbortController();
    const isAborted = (): boolean => controller.signal.aborted;
    const { pdf, util } = loadedBundle;

    // Cancel any in-flight canvas render tasks from a previous zoom click
    for (const task of renderTasksRef.current) {
      task.cancel();
    }
    renderTasksRef.current = [];

    async function paintPages() {
      try {
        const basePage = await pdf.getPage(1);
        if (isAborted()) return;

        const unscaledViewport = basePage.getViewport({ scale: 1 });
        const fitScale = Math.min(
          2.2,
          Math.max(0.35, containerWidth / unscaledViewport.width)
        );
        const targetScale = zoomMode === "fit" ? fitScale : fitScale * zoomFactor;

        onEffectiveScaleChange?.(targetScale / fitScale);

        const nextPages: RenderedPage[] = [];

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
          const page = await pdf.getPage(pageNum);
          if (isAborted()) return;

          const viewport = page.getViewport({ scale: targetScale });
          const textContent = await page.getTextContent();
          if (isAborted()) return;

          const textSpans: TextSpanItem[] = [];
          for (const rawItem of textContent.items) {
            if (!("str" in rawItem) || !rawItem.str) continue;
            const rawTransform = rawItem.transform as number[];
            const tx = util.transform(viewport.transform, rawTransform) as number[];
            const fontSize = Math.hypot(tx[2] ?? 0, tx[3] ?? 0);
            const horizontalScale =
              fontSize > 0 ? Math.hypot(tx[0] ?? 0, tx[1] ?? 0) / fontSize : 1;
            const left = tx[4] ?? 0;
            const top = (tx[5] ?? 0) - fontSize;

            textSpans.push({
              str: rawItem.str,
              left,
              top,
              fontSize,
              scaleX: horizontalScale,
            });
          }

          const rawAnnotations = await page.getAnnotations();
          if (isAborted()) return;

          const links: LinkAnnotationItem[] = [];
          for (let idx = 0; idx < rawAnnotations.length; idx += 1) {
            const ann = rawAnnotations[idx] as {
              subtype?: string;
              url?: string;
              rect?: [number, number, number, number];
            };
            if (ann.subtype === "Link" && typeof ann.url === "string" && ann.rect) {
              const t = viewport.transform;
              const t0 = t[0] ?? 1;
              const t1 = t[1] ?? 0;
              const t2 = t[2] ?? 0;
              const t3 = t[3] ?? 1;
              const t4 = t[4] ?? 0;
              const t5 = t[5] ?? 0;
              const rx1 = t0 * ann.rect[0] + t2 * ann.rect[1] + t4;
              const ry1 = t1 * ann.rect[0] + t3 * ann.rect[1] + t5;
              const rx2 = t0 * ann.rect[2] + t2 * ann.rect[3] + t4;
              const ry2 = t1 * ann.rect[2] + t3 * ann.rect[3] + t5;
              const x1 = Math.min(rx1, rx2);
              const y1 = Math.min(ry1, ry2);
              const x2 = Math.max(rx1, rx2);
              const y2 = Math.max(ry1, ry2);
              links.push({
                id: `${String(pageNum)}-${String(idx)}`,
                url: ann.url,
                left: x1,
                top: y1,
                width: Math.max(12, x2 - x1),
                height: Math.max(12, y2 - y1),
              });
            }
          }

          nextPages.push({
            pageNumber: pageNum,
            width: Math.floor(viewport.width),
            height: Math.floor(viewport.height),
            textSpans,
            links,
          });
        }

        if (isAborted()) return;
        setPages(nextPages);
        setStatus("ready");

        // Wait one frame so canvas refs are mounted at the new dimensions
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            resolve();
          });
        });
        if (isAborted()) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        for (const pageMeta of nextPages) {
          const canvas = canvasRefs.current.get(pageMeta.pageNumber);
          if (!canvas) continue;
          const ctx = canvas.getContext("2d");
          if (!ctx) continue;

          const page = await pdf.getPage(pageMeta.pageNumber);
          if (isAborted()) return;

          const viewport = page.getViewport({ scale: targetScale });
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${String(pageMeta.width)}px`;
          canvas.style.height = `${String(pageMeta.height)}px`;

          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, viewport.width, viewport.height);

          const task = page.render({
            canvasContext: ctx,
            viewport,
            canvas,
          });
          renderTasksRef.current.push(task);

          try {
            await task.promise;
          } catch (renderErr: unknown) {
            if (
              renderErr instanceof Error &&
              renderErr.name === "RenderingCancelledException"
            ) {
              return;
            }
            throw renderErr;
          }
        }
      } catch (err: unknown) {
        if (isAborted()) return;
        setStatus("error");
        setErrorMessage(
          err instanceof Error && err.message
            ? "The inline PDF preview could not be rendered in this browser."
            : "The inline PDF preview could not be rendered."
        );
      }
    }

    void paintPages();

    return () => {
      controller.abort();
      for (const task of renderTasksRef.current) {
        task.cancel();
      }
      renderTasksRef.current = [];
    };
  }, [loadedBundle, containerWidth, zoomMode, zoomFactor, onEffectiveScaleChange]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="CV document viewport"
      className="block min-h-0 flex-1 overflow-auto bg-[#e8e8ed] p-4 dark:bg-[#1a1c21]"
    >
      {status === "loading" ? (
        <div
          role="status"
          aria-live="polite"
          className="mx-auto my-12 flex max-w-xs flex-col items-center gap-3 text-center text-sm text-[#1d1d1f] dark:text-[#f5f5f7]"
        >
          <div className="h-10 w-64 animate-pulse rounded-md bg-black/10 dark:bg-white/10" />
          <p className="m-0 font-medium">Loading CV preview…</p>
        </div>
      ) : null}

      {status === "error" ? (
        <div
          role="alert"
          className="mx-auto my-10 flex max-w-md flex-col items-start gap-4 rounded-xl border border-border bg-surface-elevated p-6 text-foreground"
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <AlertCircle className="size-4 text-primary" aria-hidden="true" />
            <span>Preview unavailable</span>
          </div>
          <p className="m-0 text-sm text-muted-foreground">
            {errorMessage} You can still open the original A4 PDF in a new tab or
            download the unchanged file directly.
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href={fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground no-underline hover:opacity-90"
            >
              <ExternalLink className="size-4" aria-hidden="true" />
              <span>Open original PDF</span>
            </a>
            <a
              href={fileUrl}
              download
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border-strong bg-background px-4 py-2 text-sm font-medium text-foreground no-underline hover:bg-surface-subtle"
            >
              <Download className="size-4" aria-hidden="true" />
              <span>Download CV</span>
            </a>
          </div>
        </div>
      ) : null}

      {status === "ready" ? (
        <div className="mx-auto flex w-fit flex-col gap-6 pb-8">
          {pages.map((page) => (
            <div
              key={page.pageNumber}
              className="pdf-page-shell shrink-0"
              style={{ width: page.width, height: page.height }}
            >
              <canvas
                ref={(node) => {
                  if (node) {
                    canvasRefs.current.set(page.pageNumber, node);
                  } else {
                    canvasRefs.current.delete(page.pageNumber);
                  }
                }}
                aria-label={`CV page ${String(page.pageNumber)}`}
                className="block"
              />
              <div className="pdf-text-layer" aria-label="Selectable CV text">
                {page.textSpans.map((span, idx) => (
                  <span
                    key={`${String(page.pageNumber)}-${String(idx)}`}
                    style={{
                      left: `${String(span.left)}px`,
                      top: `${String(span.top)}px`,
                      fontSize: `${String(span.fontSize)}px`,
                      transform: `scaleX(${String(span.scaleX)})`,
                    }}
                  >
                    {span.str}
                  </span>
                ))}
              </div>
              {page.links.length > 0 ? (
                <div className="pdf-annotation-layer">
                  {page.links.map((link) => (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open link ${link.url}`}
                      style={{
                        left: `${String(link.left)}px`,
                        top: `${String(link.top)}px`,
                        width: `${String(link.width)}px`,
                        height: `${String(link.height)}px`,
                      }}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
