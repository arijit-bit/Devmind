"use client";

import { useEffect, useState } from "react";
import { ImageLoadingFrame } from "@/components/image-loading-frame";

const STATUS_STEPS = [
  "Creating image...",
  "Generating image...",
  "Almost there...",
];

interface ImageGenerationSkeletonProps {
  isLoading: boolean;
  imageUrl?: string | null;
  imageAlt?: string;
  error?: string | null;
  onRetry?: () => void;
  className?: string;
  aspectRatio?: string | number;
  width?: string | number;
  maxWidth?: string | number;
  loadingText?: string;
}

export function ImageGenerationSkeleton({
  isLoading,
  imageUrl,
  imageAlt = "Generated image",
  error,
  onRetry,
  className = "",
  aspectRatio = "1 / 1",
  width = 512,
  maxWidth = "100%",
  loadingText,
}: ImageGenerationSkeletonProps) {
  const [statusIndex, setStatusIndex] = useState(0);

  useEffect(() => {
    if (!isLoading) return;

    const id = setInterval(() => {
      setStatusIndex((index) => (index + 1) % STATUS_STEPS.length);
    }, 2200);

    return () => clearInterval(id);
  }, [isLoading]);

  return (
    <ImageLoadingFrame
      src={imageUrl}
      alt={imageAlt}
      aspectRatio={aspectRatio}
      className={className}
      loadingText={loadingText || STATUS_STEPS[statusIndex]}
      error={error}
      errorText="Image couldn't be loaded"
      onRetry={onRetry}
      width={width}
      maxWidth={maxWidth}
      forceLoading={isLoading}
    />
  );
}
