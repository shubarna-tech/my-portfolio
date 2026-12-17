"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import {
  Download,
  ExternalLink,
  FileText,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { resume } from "@/data/portfolio";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const PdfDocumentView = dynamic(() => import("./pdf-document-view"), {
  ssr: false,
  loading: () => (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-1 flex-col items-center justify-center gap-3 bg-[#e8e8ed] p-8 text-sm text-[#1d1d1f] dark:bg-[#1a1c21] dark:text-[#f5f5f7]"
    >
      <div className="h-10 w-56 animate-pulse rounded-md bg-black/10 dark:bg-white/10" />
      <p className="m-0 font-medium">Preparing PDF viewer…</p>
    </div>
  ),
});

interface CvPreviewProps {
  triggerLabel?: string;
  triggerVariant?: "default" | "outline" | "secondary" | "ghost";
  triggerSize?: "default" | "sm" | "lg";
  className?: string;
  /** Optional controlled open state (e.g., when triggered from inside a Popover) */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onCloseAutoFocus?: (event: Event) => void;
  hideTrigger?: boolean;
}

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 2.4;
const ZOOM_STEP = 0.2;

export function CvPreview({
  triggerLabel = "Preview CV",
  triggerVariant = "outline",
  triggerSize = "lg",
  className,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  onCloseAutoFocus,
  hideTrigger = false,
}: CvPreviewProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;
  const [zoomMode, setZoomMode] = useState<"fit" | "custom">("fit");
  const [zoomFactor, setZoomFactor] = useState<number>(1);
  const [displayPercent, setDisplayPercent] = useState<number>(100);

  const handleScaleChange = useCallback((ratioToFit: number) => {
    setDisplayPercent(Math.round(ratioToFit * 100));
  }, []);

  const zoomOut = () => {
    setZoomMode("custom");
    setZoomFactor((prev) => Math.max(MIN_ZOOM, Number((prev - ZOOM_STEP).toFixed(2))));
  };

  const zoomIn = () => {
    setZoomMode("custom");
    setZoomFactor((prev) => Math.min(MAX_ZOOM, Number((prev + ZOOM_STEP).toFixed(2))));
  };

  const fitWidth = () => {
    setZoomMode("fit");
    setZoomFactor(1);
    setDisplayPercent(100);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger ? (
        <DialogTrigger asChild>
          <Button
            type="button"
            variant={triggerVariant}
            size={triggerSize}
            className={className}
          >
            <FileText data-icon="inline-start" aria-hidden="true" />
            <span>{triggerLabel}</span>
          </Button>
        </DialogTrigger>
      ) : null}

      <DialogContent
        showCloseButton={false}
        {...(onCloseAutoFocus ? { onCloseAutoFocus } : {})}
        className="flex h-[100dvh] w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 bg-surface-elevated p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:h-[90dvh] sm:w-[94vw] sm:max-w-5xl sm:rounded-2xl sm:border sm:border-border sm:py-0"
      >
        {/* Top bar — stays pinned above scrollable document viewport */}
        <DialogHeader className="shrink-0 border-b border-border bg-surface-elevated px-4 py-3 text-left sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <DialogTitle className="truncate text-base font-semibold text-foreground">
                Shubarna Adhikari — Curriculum Vitae
              </DialogTitle>
              <DialogDescription className="sr-only">
                Interactive preview of Shubarna Adhikari’s one-page A4 PDF resume
                with zoom, download, and open-in-new-tab controls.
              </DialogDescription>
            </div>

            <div className="flex items-center gap-2">
              <Button asChild variant="default" size="sm" className="min-h-10 px-3.5">
                <a href={resume} download>
                  <Download data-icon="inline-start" aria-hidden="true" />
                  <span>Download CV</span>
                </a>
              </Button>
              <Button asChild variant="outline" size="sm" className="hidden min-h-10 px-3.5 sm:inline-flex">
                <a
                  href={resume}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open original PDF in a new tab"
                >
                  <ExternalLink data-icon="inline-start" aria-hidden="true" />
                  <span>Open original PDF</span>
                </a>
              </Button>
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close CV preview"
                  className="size-11"
                >
                  <X aria-hidden="true" />
                </Button>
              </DialogClose>
            </div>
          </div>

          {/* Second row on narrow screens / compact toolbar for zoom & open-in-new-tab */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
            <div className="flex items-center gap-1.5" role="group" aria-label="Zoom controls">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={zoomOut}
                disabled={zoomMode === "custom" && zoomFactor <= MIN_ZOOM}
                aria-label="Zoom out"
                className="min-h-10 min-w-10"
              >
                <ZoomOut aria-hidden="true" />
              </Button>
              <span
                className="min-w-[3.5rem] text-center font-mono text-sm text-muted-foreground tabular-nums"
                aria-live="polite"
              >
                {displayPercent}%
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={zoomIn}
                disabled={zoomMode === "custom" && zoomFactor >= MAX_ZOOM}
                aria-label="Zoom in"
                className="min-h-10 min-w-10"
              >
                <ZoomIn aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant={zoomMode === "fit" ? "secondary" : "outline"}
                size="sm"
                onClick={fitWidth}
                className="min-h-10 px-3"
              >
                <Maximize2 data-icon="inline-start" aria-hidden="true" />
                <span>Fit width</span>
              </Button>
            </div>

            <a
              href={resume}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open original PDF in a new tab"
              className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-primary underline-offset-4 hover:underline sm:hidden"
            >
              <ExternalLink className="size-3.5" aria-hidden="true" />
              <span>Open original PDF</span>
            </a>
          </div>
        </DialogHeader>

        {/* Scrollable PDF viewport — lazy-loaded only when dialog is open */}
        {open ? (
          <PdfDocumentView
            fileUrl={resume}
            zoomMode={zoomMode}
            zoomFactor={zoomFactor}
            onEffectiveScaleChange={handleScaleChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
