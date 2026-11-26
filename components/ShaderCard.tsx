"use client";

import React, { useEffect, useRef, useState } from "react";
import "./ShaderCard.css";

export type ShaderCardVariant = "gold" | "blue" | "amber" | "cyan";

const PALETTES: Record<
  ShaderCardVariant,
  { outer: string; mid: string; core: string; rgb: string }
> = {
  gold: {
    outer: "rgba(217, 119, 6, ",
    mid: "rgba(245, 158, 11, ",
    core: "rgba(254, 243, 199, ",
    rgb: "245, 158, 11",
  },
  blue: {
    outer: "rgba(29, 78, 216, ",
    mid: "rgba(56, 189, 248, ",
    core: "rgba(224, 242, 254, ",
    rgb: "56, 189, 248",
  },
  amber: {
    outer: "rgba(234, 88, 12, ",
    mid: "rgba(251, 146, 60, ",
    core: "rgba(254, 240, 138, ",
    rgb: "251, 146, 60",
  },
  cyan: {
    outer: "rgba(8, 145, 178, ",
    mid: "rgba(34, 211, 238, ",
    core: "rgba(207, 250, 254, ",
    rgb: "34, 211, 238",
  },
};

export interface ShaderCardProps {
  title?: string;
  subtitle?: string;
  description?: string;
  tag?: string;
  icon?: string;
  features?: string[];
  buttonText?: string;
  onButtonClick?: () => void;
  variant?: ShaderCardVariant;
  intensity?: number;
  className?: string;
  children?: React.ReactNode;
}

export default function ShaderCard({
  title = "Shader Card",
  subtitle = "A stunning card component with an animated shader effect",
  description,
  tag,
  icon = "✦",
  features = [
    "60fps constantly",
    "Fully customizable",
    "Lightweight & performant",
    "Responsive everywhere",
  ],
  buttonText = "Explore",
  onButtonClick,
  variant = "gold",
  intensity = 1.0,
  className = "",
  children,
}: ShaderCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const hoveredRef = useRef(false);

  useEffect(() => {
    hoveredRef.current = isHovered;
  }, [isHovered]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const card = cardRef.current;
    if (!canvas || !card) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const palette = PALETTES[variant] || PALETTES.gold;
    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = card.clientWidth;
      height = card.clientHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(card);
    resize();

    let animId = 0;
    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((e) => e.isIntersecting);
      },
      { rootMargin: "100px" }
    );
    io.observe(card);

    const startTime = performance.now();
    const reduceMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    const plumes = [
      { offset: 0, freq: 1.1, amp: 0.14, speed: 1.1, scale: 1.0 },
      { offset: 1.8, freq: 1.5, amp: 0.18, speed: 1.4, scale: 0.85 },
      { offset: 3.4, freq: 0.9, amp: 0.12, speed: 0.9, scale: 1.15 },
      { offset: 5.1, freq: 1.9, amp: 0.1, speed: 1.7, scale: 0.7 },
    ];

    const render = () => {
      if (isVisible && width > 0 && height > 0) {
        const t = reduceMotion ? 0.5 : (performance.now() - startTime) * 0.001;
        const boost = (hoveredRef.current ? 1.25 : 1.0) * intensity;

        ctx.clearRect(0, 0, width, height);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        // Base ambient horizon glow
        const baseGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 1.02,
          10,
          width * 0.5,
          height * 0.85,
          height * 0.72
        );
        baseGrad.addColorStop(0, palette.core + (0.42 * boost).toFixed(2) + ")");
        baseGrad.addColorStop(0.35, palette.mid + (0.28 * boost).toFixed(2) + ")");
        baseGrad.addColorStop(0.7, palette.outer + (0.1 * boost).toFixed(2) + ")");
        baseGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

        ctx.fillStyle = baseGrad;
        ctx.fillRect(0, 0, width, height);

        // Organic rising flame plumes
        for (let i = 0; i < plumes.length; i++) {
          const p = plumes[i];
          const cx =
            width * 0.5 +
            Math.sin(t * p.speed + p.offset) * (width * p.amp);
          const cy =
            height * (0.72 + Math.cos(t * p.speed * 0.8 + p.offset) * 0.06);
          const rx = width * 0.36 * p.scale;
          const ry = height * 0.48 * p.scale;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(1, ry / Math.max(1, rx));

          const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
          grad.addColorStop(0, palette.core + (0.28 * boost).toFixed(2) + ")");
          grad.addColorStop(0.4, palette.mid + (0.2 * boost).toFixed(2) + ")");
          grad.addColorStop(0.78, palette.outer + (0.07 * boost).toFixed(2) + ")");
          grad.addColorStop(1, "rgba(0, 0, 0, 0)");

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.restore();
      }

      if (!reduceMotion) {
        animId = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      io.disconnect();
    };
  }, [variant, intensity]);

  return (
    <article
      ref={cardRef}
      className={`shader-card shader-card--${variant} ${className}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Background luminous flame canvas (0 WebGL contexts) */}
      <div className="shader-card__canvas-wrap" aria-hidden="true">
        <canvas ref={canvasRef} className="shader-card__canvas" />
        <div className="shader-card__vignette" />
      </div>

      {/* Card Foreground Content */}
      <div className="shader-card__content">
        {children ? (
          children
        ) : (
          <>
            <div className="shader-card__header">
              {tag && <span className="shader-card__tag">{tag}</span>}
              <span className="shader-card__icon" aria-hidden="true">
                {icon}
              </span>
            </div>

            <h3 className="shader-card__title">{title}</h3>
            {subtitle && <p className="shader-card__subtitle">{subtitle}</p>}
            {description && <p className="shader-card__desc">{description}</p>}

            {features && features.length > 0 && (
              <ul className="shader-card__features">
                {features.map((feat, idx) => (
                  <li key={idx} className="shader-card__feature">
                    <span className="shader-card__feat-icon" aria-hidden="true">
                      {idx === 0 ? "⚡" : idx === 1 ? "◈" : idx === 2 ? "⚙" : "✦"}
                    </span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="shader-card__footer">
              <button
                type="button"
                className="shader-card__btn"
                onClick={onButtonClick}
              >
                {buttonText}
              </button>
            </div>
          </>
        )}
      </div>
    </article>
  );
}
