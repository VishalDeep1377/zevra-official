"use client";

import React, { useEffect, useRef, useState } from "react";
import "./ShaderCard.css";

const VERTEX_SHADER = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uColor1; // Base/outer flame glow
uniform vec3 uColor2; // Mid plume flame
uniform vec3 uColor3; // Hot luminous core
uniform float uIntensity;

// Hash & 2D noise functions
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Fractional Brownian Motion for turbulent flame simulation
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(cos(0.52), sin(0.52), -sin(0.52), cos(0.52));
  for (int i = 0; i < 5; ++i) {
    v += a * noise(p);
    p = rot * p * 2.08 + vec2(42.1, 19.3);
    a *= 0.48;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution.xy;

  // Normalized coordinates: x from -1 to 1, y from 0 (bottom) to 1 (top)
  float x = (uv.x - 0.5) * 2.0;
  float y = uv.y;

  float t = uTime * 0.9;

  // Flame flow distortion: rises upward with natural turbulence
  vec2 flameUv = vec2(x * 1.4, y * 1.8 - t * 0.7);
  float n1 = fbm(flameUv);
  float n2 = fbm(flameUv * 1.8 + vec2(n1 * 1.2, -t * 0.5));

  // Taper: flame blooms at bottom and parabolic tapers upward
  float taper = clamp(1.0 - y * 1.55, 0.0, 1.0);
  taper = pow(taper, 1.25);

  // Plume radius with organic turbulence
  float plumeDist = abs(x + (n2 - 0.5) * 0.65 * taper);
  float flameWidth = 0.58 * taper + 0.22 * n1 * taper;

  // Smooth flame silhouette
  float flame = smoothstep(flameWidth, flameWidth * 0.15, plumeDist) * taper;

  // Additional micro-embers / wisps
  float wisps = fbm(vec2(x * 3.5, y * 3.2 - t * 1.2));
  flame += wisps * 0.18 * taper * smoothstep(0.7, 0.1, plumeDist);

  // Vertical falloff: disappears smoothly towards middle of card
  flame *= smoothstep(0.85, 0.08, y);
  flame = clamp(flame * 1.35, 0.0, 1.0);

  // Ambient bottom glow / horizon halo
  float ambientGlow = exp(-y * 3.2) * exp(-abs(x) * 1.1) * 0.42;

  // Multi-tier luminous coloring (Base -> Mid -> Hot Core)
  vec3 col = mix(uColor1, uColor2, smoothstep(0.12, 0.65, flame));
  col = mix(col, uColor3, smoothstep(0.55, 0.98, flame));
  col += uColor1 * ambientGlow;

  float alpha = clamp(flame * 0.92 + ambientGlow * 0.65, 0.0, 1.0) * uIntensity;

  fragColor = vec4(col * alpha, alpha);
}
`;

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
