"use client";

import { useEffect, useState } from "react";
import { AlertCircle, RefreshCw, ImageIcon } from "lucide-react";

// ─── Status labels that cycle during generation ───────────────────────────────
const STATUS_STEPS = [
  "Generating image…",
  "Creating preview…",
  "Rendering details…",
  "Applying finishing touches…",
  "Almost ready…",
];

interface ImageGenerationSkeletonProps {
  /** Whether the API call is still in progress */
  isLoading: boolean;
  /** Final image URL once ready (undefined while loading) */
  imageUrl?: string | null;
  /** Alt text for the revealed image */
  imageAlt?: string;
  /** Error message string if generation failed */
  error?: string | null;
  /** Called when the user clicks "Retry" on the error state */
  onRetry?: () => void;
  /** Optional extra class names on the root wrapper */
  className?: string;
}

export function ImageGenerationSkeleton({
  isLoading,
  imageUrl,
  imageAlt = "Generated image",
  error,
  onRetry,
  className = "",
}: ImageGenerationSkeletonProps) {
  const [statusIndex, setStatusIndex] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(false);

  // Cycle the status label while loading
  useEffect(() => {
    if (!isLoading) return;
    setStatusIndex(0);
    const id = setInterval(() => {
      setStatusIndex((i) => (i + 1) % STATUS_STEPS.length);
    }, 2200);
    return () => clearInterval(id);
  }, [isLoading]);

  // Reset imgLoaded when a new URL comes in
  useEffect(() => {
    if (imageUrl) setImgLoaded(false);
  }, [imageUrl]);

  const showSkeleton = isLoading && !error;
  const showImage = !isLoading && !error && imageUrl;
  const showError = !!error;

  return (
    <div className={`flex flex-col w-full gap-2 ${className}`}>

      {/* ── Status header — lives OUTSIDE the skeleton box, above it ── */}
      {showSkeleton && (
        <div className="flex items-center gap-2 px-1" aria-live="polite" aria-atomic="true">
          <div className="rounded-full bg-primary/10 p-1.5 motion-safe:animate-[pulse_2.4s_ease-in-out_infinite]">
            <ImageIcon className="h-4 w-4 text-primary/70" />
          </div>
          <span className="text-sm font-medium text-foreground/70 tracking-wide transition-all duration-500">
            {STATUS_STEPS[statusIndex]}
          </span>
        </div>
      )}

      {/* ── Skeleton — w-full + aspect-square so it exactly matches the image ── */}
      {showSkeleton && (
        <div
          role="status"
          aria-label="Generating image"
          className="relative w-[512px] max-w-full aspect-square overflow-hidden rounded-2xl border border-border/40 bg-muted/20 shadow-md"
        >
          {/* Shimmer sweep — disabled when prefers-reduced-motion */}
          <div className="absolute inset-0 z-10 motion-safe:animate-[shimmer_2s_linear_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />

          {/* Interior "artwork strokes" — faint pulsing blocks imitating image content */}
          <div className="absolute inset-0 z-0 flex flex-col justify-center items-center gap-4 p-10 motion-safe:animate-pulse">
            <div className="w-full h-2/5 rounded-xl bg-primary/8" />
            <div className="flex w-full gap-4">
              <div className="h-24 flex-1 rounded-xl bg-primary/6" />
              <div className="h-24 flex-1 rounded-xl bg-primary/10" />
            </div>
            <div className="w-3/4 h-12 rounded-xl bg-primary/6" />
          </div>
        </div>
      )}

      {/* ── Real Image — same w-full so dimensions are identical to the skeleton ── */}
      {showImage && (
        <div
          className={`relative w-[512px] max-w-full overflow-hidden rounded-2xl border border-border/50 shadow-md transition-all duration-700 ${
            imgLoaded ? "opacity-100 scale-100" : "opacity-0 scale-[0.98]"
          }`}
        >
          {!imgLoaded && (
            <div className="absolute inset-0 w-full aspect-square bg-muted/20 animate-pulse rounded-2xl" />
          )}
          <img
            src={imageUrl!}
            alt={imageAlt}
            onLoad={() => setImgLoaded(true)}
            className="block w-full h-auto"
          />
        </div>
      )}

      {/* ── Error State ── */}
      {showError && (
        <div
          className="flex flex-col items-center justify-center gap-4 w-full rounded-2xl border border-destructive/30 bg-destructive/5 p-8 shadow-sm"
          role="alert"
        >
          <AlertCircle className="h-8 w-8 text-destructive/70" />
          <p className="text-sm text-center font-medium text-foreground/80 max-w-[280px]">
            {error}
          </p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="inline-flex items-center gap-2 rounded-lg bg-primary/10 hover:bg-primary/20 border border-primary/20 px-4 py-2 text-sm font-medium text-primary transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
          )}
        </div>
      )}
    </div>
  );
}
