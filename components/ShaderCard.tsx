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

const PALETTES: Record<ShaderCardVariant, { c1: [number, number, number]; c2: [number, number, number]; c3: [number, number, number] }> = {
  // ZEVRA Solar Gold flame (matches landing page primary gold theme)
  gold: {
    c1: [0.85, 0.52, 0.08], // Deep amber gold
    c2: [0.98, 0.74, 0.22], // Radiant warm gold
    c3: [1.0, 0.96, 0.78],  // White-hot flame core
  },
  // ZEVRA Cyber Blue flame (matches AI & Software Development Club accents)
  blue: {
    c1: [0.12, 0.28, 0.88], // Deep royal sapphire
    c2: [0.22, 0.65, 0.98], // Electric cyan-blue
    c3: [0.92, 0.97, 1.0],  // Plasma white core
  },
  // Warm Amber flame
  amber: {
    c1: [0.92, 0.42, 0.06], // Deep ember
    c2: [0.99, 0.65, 0.15], // Golden honey
    c3: [1.0, 0.94, 0.72],  // Luminous highlight
  },
  // Cyber Cyan flame
  cyan: {
    c1: [0.03, 0.55, 0.65], // Dark teal-cyan
    c2: [0.18, 0.82, 0.92], // Vivid turquoise
    c3: [0.88, 0.99, 1.0],  // Brilliant core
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

  useEffect(() => {
    const canvas = canvasRef.current;
    const card = cardRef.current;
    if (!canvas || !card) return;

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
    });
    if (!gl) return;

    const vs = gl.createShader(gl.VERTEX_SHADER)!;
    gl.shaderSource(vs, VERTEX_SHADER);
    gl.compileShader(vs);

    const fs = gl.createShader(gl.FRAGMENT_SHADER)!;
    gl.shaderSource(fs, FRAGMENT_SHADER);
    gl.compileShader(fs);

    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteProgram(program);
      return;
    }

    const vao = gl.createVertexArray();
    const buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW
    );
    const aPos = gl.getAttribLocation(program, "aPosition");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, "uResolution");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uColor1 = gl.getUniformLocation(program, "uColor1");
    const uColor2 = gl.getUniformLocation(program, "uColor2");
    const uColor3 = gl.getUniformLocation(program, "uColor3");
    const uIntensity = gl.getUniformLocation(program, "uIntensity");

    const palette = PALETTES[variant] || PALETTES.gold;

    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = card.clientWidth;
      height = card.clientHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
    };

    const ro = new ResizeObserver(resize);
    ro.observe(card);
    resize();

    let animId = 0;
    const startTime = performance.now();
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    const render = () => {
      if (gl.isContextLost()) return;

      const elapsed = (performance.now() - startTime) * 0.001;
      const t = reduceMotion ? 0.5 : elapsed;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(program);
      gl.uniform2f(uResolution, width, height);
      gl.uniform1f(uTime, t);
      gl.uniform3f(uColor1, palette.c1[0], palette.c1[1], palette.c1[2]);
      gl.uniform3f(uColor2, palette.c2[0], palette.c2[1], palette.c2[2]);
      gl.uniform3f(uColor3, palette.c3[0], palette.c3[1], palette.c3[2]);
      gl.uniform1f(uIntensity, intensity * (isHovered ? 1.25 : 1.0));

      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteProgram(program);
    };
  }, [variant, intensity, isHovered]);

  return (
    <article
      ref={cardRef}
      className={`shader-card shader-card--${variant} ${className}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Background WebGL luminous flame canvas */}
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
