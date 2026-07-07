"use client";

import React from "react";
import { useTheme } from "next-themes";

interface GlowingOrbProps {
  /** Size in pixels — the container will be a square of this size. Default: 160 */
  size?: number;
  /** Extra className on the outer wrapper */
  className?: string;
}

/**
 * Siri-style 3-D glowing orb.
 * Layers use mix-blend-mode:screen so they blend like real light.
 * All animation is pure CSS — zero JS, zero re-renders.
 */
export function GlowingOrb({ size = 160, className = "" }: GlowingOrbProps) {
  const px = `${size}px`;
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <div
      className={`glowing-orb-root ${className}`}
      style={{
        width: px,
        height: px,
        /* Dark: black drop-shadow kills the coloured halo leaking onto bg.
           Light: keep the subtle violet glow. */
        filter: isDark
          ? "drop-shadow(0 0 10px rgba(0,0,0,0.9))"
          : "drop-shadow(0 0 14px rgba(130,100,255,0.35))",
      }}
      aria-hidden="true"
    >
      {/* Layer 1 — Deep blue core */}
      <div className="gorb-layer gorb-l1" />
      {/* Layer 2 — Pink/purple swirl */}
      <div className="gorb-layer gorb-l2" />
      {/* Layer 3 — Cyan highlight */}
      <div className="gorb-layer gorb-l3" />
      {/* Layer 4 — Bright white energy center */}
      <div className="gorb-center" />

      <style jsx>{`
        /* ── Orb root ── */
        .glowing-orb-root {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          /* Gentle listen-pulse on the whole container */
          animation: gorb-listen 2.6s infinite alternate ease-in-out;
          flex-shrink: 0;
        }

        /* ── Shared layer base ── */
        .gorb-layer {
          position: absolute;
          width: 100%;
          height: 100%;
          mix-blend-mode: screen;   /* Light-additive blending */
          filter: blur(20px);
          opacity: 0.9;
        }

        /* Layer 1 — Deep blue */
        .gorb-l1 {
          background: linear-gradient(45deg, #0055ff, #00d4ff);
          animation: gorb-morph 7s infinite linear;
        }

        /* Layer 2 — Magenta/violet — counter-rotates */
        .gorb-l2 {
          background: linear-gradient(135deg, #ff00cc, #4400ff);
          animation: gorb-morph 5s infinite linear reverse;
          transform-origin: 45% 55%;
        }

        /* Layer 3 — Bright cyan, slightly smaller */
        .gorb-l3 {
          width: 80%;
          height: 80%;
          background: linear-gradient(90deg, #00ffcc, #0088ff);
          animation: gorb-morph 4s infinite linear;
          transform-origin: 55% 45%;
          filter: blur(15px);
        }

        /* Layer 4 — White energy core */
        .gorb-center {
          position: absolute;
          width: 38%;
          height: 38%;
          background: #ffffff;
          /* Coloured halo kept — dark-mode outer drop-shadow absorbs it */
          box-shadow: 0 0 40px #fff, 0 0 80px #00d4ff, 0 0 120px #a855f7;
          border-radius: 50%;
          filter: blur(8px);
          animation: gorb-core-pulse 1.6s infinite alternate ease-in-out;
        }

        /* ── Blurred border mask — softens hard orb edge ── */
        .glowing-orb-root::after {
          content: "";
          position: absolute;
          inset: -4px;
          border-radius: 50%;
          /* Radial mask fades to transparent in the centre, darkens the rim */
          background: radial-gradient(
            circle,
            transparent 55%,
            rgba(0, 0, 0, 0.55) 80%,
            rgba(0, 0, 0, 0.85) 100%
          );
          filter: blur(6px);
          pointer-events: none;
          z-index: 10;
        }

        /* ── Keyframes ── */

        /* Organic blob morph + full rotation */
        @keyframes gorb-morph {
          0% {
            border-radius: 40% 60% 70% 30% / 40% 50% 60% 50%;
            transform: rotate(0deg);
          }
          34% {
            border-radius: 70% 30% 50% 50% / 30% 30% 70% 70%;
          }
          67% {
            border-radius: 100% 60% 60% 100% / 100% 100% 60% 60%;
          }
          100% {
            border-radius: 40% 60% 70% 30% / 40% 50% 60% 50%;
            transform: rotate(360deg);
          }
        }

        /* Whole-orb opacity "breathing" (fixed size) */
        @keyframes gorb-listen {
          0%   { opacity: 0.88; }
          100% { opacity: 1;    }
        }

        /* Inner white core throb (fixed size) */
        @keyframes gorb-core-pulse {
          0%   { opacity: 0.7; }
          100% { opacity: 1;   }
        }
      `}</style>
    </div>
  );
}
