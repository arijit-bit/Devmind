"use client";

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";

const loadedImageUrls = new Set<string>();

type ImageFit = "cover" | "contain";

interface ImageLoadingFrameProps {
  src?: string | null;
  alt: string;
  aspectRatio?: string | number;
  className?: string;
  loadingText?: string;
  error?: string | null;
  errorText?: string;
  onRetry?: () => void;
  width?: string | number;
  maxWidth?: string | number;
  objectFit?: ImageFit;
  forceLoading?: boolean;
  children?: ReactNode;
}

type ImageStatus = "loading" | "loaded" | "error";

const toCssLength = (value?: string | number) => {
  if (typeof value === "number") return `${value}px`;
  return value;
};

const toCssAspectRatio = (value: string | number) => {
  if (typeof value === "number") return `${value}`;
  return value;
};

export function ImageLoadingFrame({
  src,
  alt,
  aspectRatio = "1 / 1",
  className = "",
  loadingText = "Loading image...",
  error,
  errorText = "Image couldn't be loaded",
  onRetry,
  width = 512,
  maxWidth = "100%",
  objectFit = "cover",
  forceLoading = false,
  children,
}: ImageLoadingFrameProps) {
  const normalizedSrc = typeof src === "string" && src.trim() ? src : null;
  const [loadedSrc, setLoadedSrc] = useState<string | null>(
    normalizedSrc && loadedImageUrls.has(normalizedSrc) ? normalizedSrc : null
  );
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const style = useMemo(
    () => ({
      "--image-frame-width": toCssLength(width),
      "--image-frame-max-width": toCssLength(maxWidth),
      "--image-frame-aspect-ratio": toCssAspectRatio(aspectRatio),
    } as CSSProperties),
    [aspectRatio, maxWidth, width]
  );

  const imageStatus: ImageStatus =
    normalizedSrc && (loadedImageUrls.has(normalizedSrc) || loadedSrc === normalizedSrc)
      ? "loaded"
      : normalizedSrc && failedSrc === normalizedSrc
        ? "error"
        : "loading";
  const hasError = !!error || imageStatus === "error";
  const isLoaded = !!normalizedSrc && imageStatus === "loaded" && !hasError && !forceLoading;
  const showSkeleton = !hasError && !isLoaded;

  return (
    <span
      className={`image-loading-frame ${className}`}
      style={style}
      aria-busy={showSkeleton || undefined}
    >
      {showSkeleton && loadingText && (
        <span className="image-loading-frame-status" aria-hidden="true">
          <span className="image-loading-frame-text">
            {loadingText}
          </span>
        </span>
      )}

      <span className="image-loading-frame-box">
        {normalizedSrc && (
          <img
            src={normalizedSrc}
            alt={alt}
            draggable={false}
            onLoad={() => {
              loadedImageUrls.add(normalizedSrc);
              setLoadedSrc(normalizedSrc);
              setFailedSrc(null);
            }}
            onError={() => setFailedSrc(normalizedSrc)}
            className="image-loading-frame-image"
            style={{ objectFit }}
          />
        )}

        <span
          aria-hidden="true"
          className={`image-loading-frame-skeleton ${showSkeleton ? "is-visible" : ""}`}
        />

        {hasError && (
          <span className="image-loading-frame-error" role="alert">
            <span className="image-loading-frame-error-text">{error || errorText}</span>
            {onRetry && (
              <button
                type="button"
                className="image-loading-frame-retry"
                onClick={onRetry}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            )}
          </span>
        )}

        {children}
      </span>

      <style jsx>{`
        .image-loading-frame {
          display: block;
          width: var(--image-frame-width, 512px);
          max-width: min(var(--image-frame-max-width, 100%), 100%);
          min-width: 0;
          flex-shrink: 1;
          vertical-align: top;
        }

        .image-loading-frame-status {
          display: flex;
          width: 100%;
          align-items: center;
          justify-content: flex-start;
          min-height: 26px;
          margin-bottom: 8px;
          padding-left: 2px;
        }

        .image-loading-frame-box {
          position: relative;
          display: block;
          width: 100%;
          aspect-ratio: var(--image-frame-aspect-ratio, 1 / 1);
          overflow: hidden;
          border-radius: 14px;
          border: 1px solid color-mix(in oklch, var(--border) 82%, transparent);
          background: color-mix(in oklch, var(--muted) 84%, var(--background));
          box-shadow: 0 1px 2px oklch(0 0 0 / 4%);
        }

        .image-loading-frame-image {
          position: absolute;
          inset: 0;
          z-index: 2;
          display: block;
          width: 100%;
          height: 100%;
          opacity: ${isLoaded ? 1 : 0};
          transition: opacity 300ms ease;
        }

        .image-loading-frame-skeleton {
          position: absolute;
          inset: 0;
          z-index: 1;
          overflow: hidden;
          background: oklch(0.925 0.006 260);
          opacity: 0;
          pointer-events: none;
          transition: opacity 300ms ease;
        }

        .image-loading-frame-skeleton.is-visible {
          opacity: 1;
        }

        .image-loading-frame-skeleton::before {
          content: "";
          position: absolute;
          inset: 0;
          width: 55%;
          transform: translateX(-120%);
          background: linear-gradient(
            90deg,
            transparent 0%,
            oklch(1 0 0 / 18%) 48%,
            transparent 100%
          );
        }

        .image-loading-frame-skeleton.is-visible::before {
          animation: image-frame-shimmer 1.6s ease-in-out infinite;
        }

        .image-loading-frame-text {
          position: relative;
          max-width: calc(100% - 12px);
          padding: 2px 0;
          overflow: hidden;
          background:
            linear-gradient(
              105deg,
              color-mix(in oklch, var(--muted-foreground) 78%, transparent) 0%,
              color-mix(in oklch, var(--foreground) 58%, var(--muted-foreground)) 34%,
              color-mix(in oklch, var(--foreground) 90%, white) 48%,
              color-mix(in oklch, var(--foreground) 58%, var(--muted-foreground)) 62%,
              color-mix(in oklch, var(--muted-foreground) 78%, transparent) 100%
            );
          background-size: 280% 100%;
          background-position: 130% 50%;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          font-size: 0.82rem;
          font-weight: 600;
          line-height: 1.4;
          text-align: center;
          letter-spacing: 0;
          text-shadow: 0 0 10px color-mix(in oklch, var(--foreground) 10%, transparent);
          white-space: nowrap;
          text-overflow: ellipsis;
          user-select: none;
          filter: drop-shadow(0 0 8px color-mix(in oklch, var(--foreground) 8%, transparent));
          will-change: background-position;
          animation: image-frame-text-shine 2.8s cubic-bezier(0.45, 0, 0.25, 1) infinite;
        }

        .image-loading-frame-error {
          position: absolute;
          inset: 0;
          z-index: 3;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 12px;
          padding: 20px;
          background: color-mix(in oklch, var(--muted) 78%, var(--background));
          color: var(--muted-foreground);
          text-align: center;
        }

        .image-loading-frame-error-text {
          font-size: 0.86rem;
          font-weight: 500;
          line-height: 1.4;
        }

        .image-loading-frame-retry {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          min-height: 34px;
          border-radius: 9px;
          border: 1px solid color-mix(in oklch, var(--border) 88%, transparent);
          background: color-mix(in oklch, var(--card) 90%, transparent);
          color: var(--foreground);
          padding: 7px 12px;
          font-size: 0.8rem;
          font-weight: 600;
          transition: background-color 160ms ease, border-color 160ms ease;
        }

        .image-loading-frame-retry:hover {
          background: var(--accent);
          border-color: color-mix(in oklch, var(--border) 60%, var(--foreground));
        }

        .image-loading-frame-retry:focus-visible {
          outline: 2px solid var(--ring);
          outline-offset: 2px;
        }

        :global(.dark) .image-loading-frame-box {
          background: oklch(0.22 0 0);
          box-shadow: none;
        }

        :global(.dark) .image-loading-frame-skeleton {
          background: oklch(0.245 0 0);
        }

        :global(.dark) .image-loading-frame-skeleton::before {
          background: linear-gradient(
            90deg,
            transparent 0%,
            oklch(1 0 0 / 6%) 48%,
            transparent 100%
          );
        }

        :global(.dark) .image-loading-frame-text {
          background:
            linear-gradient(
              105deg,
              oklch(0.62 0 0 / 80%) 0%,
              oklch(0.78 0 0 / 88%) 34%,
              oklch(0.98 0 0 / 96%) 48%,
              oklch(0.78 0 0 / 88%) 62%,
              oklch(0.62 0 0 / 80%) 100%
            );
          background-size: 280% 100%;
          background-position: 130% 50%;
          -webkit-background-clip: text;
          background-clip: text;
          text-shadow: 0 0 10px oklch(1 0 0 / 6%);
          filter: drop-shadow(0 0 8px oklch(1 0 0 / 6%));
        }

        :global(.dark) .image-loading-frame-error {
          background: oklch(0.245 0 0);
        }

        @keyframes image-frame-shimmer {
          0% {
            transform: translateX(-120%);
          }
          100% {
            transform: translateX(220%);
          }
        }

        @keyframes image-frame-text-shine {
          0% {
            background-position: 130% 50%;
          }
          45% {
            background-position: 50% 50%;
          }
          90%,
          100% {
            background-position: -130% 50%;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .image-loading-frame-image,
          .image-loading-frame-skeleton {
            transition: none;
          }

          .image-loading-frame-skeleton::before {
            animation: none;
            opacity: 0;
          }

          .image-loading-frame-text {
            animation: none;
            background: none;
            color: color-mix(in oklch, var(--foreground) 54%, transparent);
            text-shadow: none;
            filter: none;
          }
        }

        @media (max-width: 550px) {
          .image-loading-frame {
            width: 100%;
            max-width: 100%;
          }

          .image-loading-frame-box {
            min-height: 220px;
          }
        }
      `}</style>
    </span>
  );
}
