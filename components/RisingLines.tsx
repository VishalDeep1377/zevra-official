"use client";

import { useEffect, useRef } from "react";
import "./RisingLines.css";

interface Filament {
  x: number;
  height: number;
  maxHeight: number;
  speed: number;
  width: number;
  opacity: number;
  targetOpacity: number;
  hueVariant: number; // 0 for primary purple, 1 for magenta/fuchsia, 2 for lilac/white
  sparkleSize: number;
  phase: number;
  sparklePulse: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  pulseSpeed: number;
  phase: number;
  color: string;
}

export interface RisingLinesProps {
  color?: string;           // Base purple e.g. #a855f7
  secondaryColor?: string;  // Lilac/Fuchsia e.g. #c084fc
  accentColor?: string;     // Warm Gold/Champagne e.g. #ffd77a
  lineCount?: number;
  particleCount?: number;
  speed?: number;
  horizonGlow?: boolean;
  className?: string;
}

export default function RisingLines({
  color = "#9333ea",
  secondaryColor = "#c084fc",
  accentColor = "#ffd77a",
  lineCount = 85,
  particleCount = 28,
  speed = 0.7,
  horizonGlow = true,
  className = "",
}: RisingLinesProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let width = (canvas.width = container.clientWidth);
    let height = (canvas.height = container.clientHeight);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    // Harmonized palette: soft ethereal purples with delicate gold & champagne accents
    const colors = [
      "rgba(168, 85, 247, ",   // Purple
      "rgba(192, 132, 252, ",  // Lilac
      "rgba(147, 51, 234, ",   // Deep Violet
      "rgba(242, 184, 75, ",   // ZEVRA Gold
      "rgba(255, 215, 122, ",  // Soft Champagne
      "rgba(224, 231, 255, ",  // Ice White-Lilac
    ];

    // Initialize filaments
    const filaments: Filament[] = [];
    const count = Math.max(40, Math.min(lineCount, Math.floor(width / 12)));

    for (let i = 0; i < count; i++) {
      const x = (i / count) * width + (Math.random() - 0.5) * (width / count) * 1.8;
      // Gentle height distribution: stay largely in lower half, only rare soft whispers higher
      const isTower = Math.random() < 0.12;
      const maxHeight = isTower
        ? height * (0.35 + Math.random() * 0.22)
        : height * (0.06 + Math.pow(Math.random(), 2) * 0.28);

      filaments.push({
        x: Math.max(4, Math.min(width - 4, x)),
        height: Math.random() * maxHeight,
        maxHeight,
        speed: (0.25 + Math.random() * 0.6) * speed,
        width: 0.85,
        opacity: 0.15 + Math.random() * 0.35,
        targetOpacity: 0.2 + Math.random() * 0.4,
        hueVariant: Math.floor(Math.random() * colors.length),
        sparkleSize: 0.8 + Math.random() * 1.2,
        phase: Math.random() * Math.PI * 2,
        sparklePulse: 1 + Math.random() * 2,
      });
    }

    // Initialize subtle floating particles
    const particles: Particle[] = [];
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: height - Math.random() * (height * 0.6),
        vx: (Math.random() - 0.5) * 0.15 * speed,
        vy: -(0.1 + Math.random() * 0.35) * speed,
        size: 0.6 + Math.random() * 1.2,
        alpha: 0.08 + Math.random() * 0.35,
        pulseSpeed: 0.8 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    let lastTime = performance.now();
    let mouseX = -1000;
    let mouseY = -1000;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
    };

    const onPointerLeave = () => {
      mouseX = -1000;
      mouseY = -1000;
    };

    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerleave", onPointerLeave);

    const handleResize = () => {
      if (!container || !canvas) return;
      width = container.clientWidth;
      height = container.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);

      filaments.forEach((f, idx) => {
        f.x = (idx / filaments.length) * width + (Math.random() - 0.5) * (width / filaments.length) * 1.8;
        f.x = Math.max(4, Math.min(width - 4, f.x));
        const isTower = Math.random() < 0.12;
        f.maxHeight = isTower
          ? height * (0.35 + Math.random() * 0.22)
          : height * (0.06 + Math.pow(Math.random(), 2) * 0.28);
      });
    };

    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    const horizonY = height - 1;

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      // 1. Soft ethereal horizon bloom (no harsh lines, delicate glow)
      if (horizonGlow) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        // Broad ambient upward bloom
        const ambientBloom = ctx.createRadialGradient(
          width / 2,
          horizonY,
          5,
          width / 2,
          horizonY,
          width * 0.5
        );
        ambientBloom.addColorStop(0, "rgba(168, 85, 247, 0.18)");
        ambientBloom.addColorStop(0.25, "rgba(147, 51, 234, 0.08)");
        ambientBloom.addColorStop(0.6, "rgba(242, 184, 75, 0.03)");
        ambientBloom.addColorStop(1, "rgba(0, 0, 0, 0)");

        ctx.fillStyle = ambientBloom;
        ctx.fillRect(0, 0, width, height);

        // Gentle soft horizon line (low opacity, blended into background)
        const horizonFlare = ctx.createLinearGradient(0, horizonY - 18, 0, horizonY);
        horizonFlare.addColorStop(0, "rgba(168, 85, 247, 0)");
        horizonFlare.addColorStop(0.7, "rgba(192, 132, 252, 0.15)");
        horizonFlare.addColorStop(1, "rgba(245, 208, 254, 0.35)");

        ctx.fillStyle = horizonFlare;
        ctx.fillRect(0, horizonY - 18, width, 18);

        // Thin soft hairline
        ctx.strokeStyle = "rgba(224, 231, 255, 0.35)";
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(0, horizonY);
        ctx.lineTo(width, horizonY);
        ctx.stroke();

        ctx.restore();
      }

      // 2. Draw rising filaments with transparent light alpha
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      const timeSec = now * 0.001;

      for (let i = 0; i < filaments.length; i++) {
        const f = filaments[i];

        if (!reduceMotion) {
          f.height += f.speed * dt * 55;
          if (f.height > f.maxHeight) {
            f.height = 0;
            const isTower = Math.random() < 0.12;
            f.maxHeight = isTower
              ? height * (0.35 + Math.random() * 0.22)
              : height * (0.06 + Math.pow(Math.random(), 2) * 0.28);
            f.speed = (0.25 + Math.random() * 0.6) * speed;
            f.hueVariant = Math.floor(Math.random() * colors.length);
          }
        }

        const topY = horizonY - f.height;
        const colPrefix = colors[f.hueVariant];

        // Soft mouse proximity reaction
        const distToMouse = Math.hypot(f.x - mouseX, horizonY - f.height * 0.5 - mouseY);
        const mouseFactor = distToMouse < 120 ? 1 + (1 - distToMouse / 120) * 0.5 : 1;

        const alpha = Math.min(0.55, f.opacity * mouseFactor);

        // Gentle gradient: fading into the background at the tip
        const lineGrad = ctx.createLinearGradient(f.x, horizonY, f.x, topY);
        lineGrad.addColorStop(0, colPrefix + (alpha * 0.95).toFixed(3) + ")");
        lineGrad.addColorStop(0.3, colPrefix + (alpha * 0.75).toFixed(3) + ")");
        lineGrad.addColorStop(0.85, colPrefix + (alpha * 0.35).toFixed(3) + ")");
        lineGrad.addColorStop(1, colPrefix + "0)");

        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = f.width;
        ctx.beginPath();
        ctx.moveTo(f.x, horizonY);
        ctx.lineTo(f.x, topY);
        ctx.stroke();

        // Subtle soft spark at tip
        if (f.height > 10) {
          const pulse = 0.6 + 0.4 * Math.sin(timeSec * f.sparklePulse + f.phase);
          const sparkR = f.sparkleSize * pulse;

          const sparkGrad = ctx.createRadialGradient(f.x, topY, 0, f.x, topY, sparkR * 2.2);
          sparkGrad.addColorStop(0, "rgba(255, 255, 255, " + (alpha * 0.9).toFixed(3) + ")");
          sparkGrad.addColorStop(0.4, colPrefix + (alpha * 0.5).toFixed(3) + ")");
          sparkGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

          ctx.fillStyle = sparkGrad;
          ctx.beginPath();
          ctx.arc(f.x, topY, sparkR * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Ambient dust specks (soft, low opacity)
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (!reduceMotion) {
          p.x += p.vx;
          p.y += p.vy;

          if (p.y < 0) {
            p.y = horizonY - Math.random() * 20;
            p.x = Math.random() * width;
          }
          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
        }

        const pulse = 0.5 + 0.5 * Math.sin(timeSec * p.pulseSpeed + p.phase);
        const currentAlpha = Math.min(0.4, p.alpha * pulse);

        const pGrad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2);
        pGrad.addColorStop(0, "rgba(255, 255, 255, " + currentAlpha.toFixed(3) + ")");
        pGrad.addColorStop(0.45, p.color + (currentAlpha * 0.7).toFixed(3) + ")");
        pGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [color, secondaryColor, accentColor, lineCount, particleCount, speed, horizonGlow]);

  return (
    <div ref={containerRef} className={`rising-lines-container ${className}`} aria-hidden="true">
      <canvas ref={canvasRef} className="rising-lines-canvas" />
    </div>
  );
}
