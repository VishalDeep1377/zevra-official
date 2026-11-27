"use client";

import { useEffect, useRef } from "react";

interface Vec3 {
  x: number;
  y: number;
  z: number;
  isFlare: boolean;
  isHeroFlare: boolean;
  phase: number;
}

interface ProjectedVertex {
  sx: number;
  sy: number;
  z: number;
  isFlare: boolean;
  isHeroFlare: boolean;
  phase: number;
}

function buildFibonacciSphere(count: number): { vertices: Vec3[]; edges: [number, number][] } {
  const vertices: Vec3[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    vertices.push({
      x: Math.cos(theta) * radiusAtY,
      y,
      z: Math.sin(theta) * radiusAtY,
      isFlare: i % 11 === 2,
      isHeroFlare: i === 18,
      phase: (i * 0.71) % (Math.PI * 2),
    });
  }

  const edgeSet = new Set<string>();
  const edges: [number, number][] = [];

  for (let i = 0; i < count; i++) {
    const dists: { j: number; d: number }[] = [];
    for (let j = 0; j < count; j++) {
      if (i === j) continue;
      const dx = vertices[i].x - vertices[j].x;
      const dy = vertices[i].y - vertices[j].y;
      const dz = vertices[i].z - vertices[j].z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < 0.43 * 0.43) {
        dists.push({ j, d });
      }
    }
    dists.sort((a, b) => a.d - b.d);
    for (const { j } of dists.slice(0, 5)) {
      const a = Math.min(i, j);
      const b = Math.max(i, j);
      const key = `${a}-${b}`;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        edges.push([a, b]);
      }
    }
  }

  return { vertices, edges };
}

export default function ZevraLogo3D() {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { vertices, edges } = buildFibonacciSphere(108);
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let width = 380;
    let height = 320;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let isInView = true;

    const resize = () => {
      const rect = root.getBoundingClientRect();
      width = Math.max(240, Math.floor(rect.width));
      height = Math.max(240, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(root);

    let rotY = 0.4;
    let rotX = 0.2;
    let velY = 0.0032;
    let velX = 0;
    let targetTiltX = 0;
    let targetTiltY = 0;
    let curTiltX = 0;
    let curTiltY = 0;
    let time = 0;
    let rafId: number | null = null;

    let isDragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = root.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        targetTiltY = nx * 0.26;
        targetTiltX = ny * 0.2;
      }
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      velY = dx * 0.008;
      velX = dy * 0.008;
      rotY += velY;
      rotX = Math.max(-1, Math.min(1, rotX + velX));
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const onPointerLeave = () => {
      targetTiltX = 0;
      targetTiltY = 0;
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    root.addEventListener("pointerleave", onPointerLeave);

    const io = new IntersectionObserver(
      (entries) => {
        isInView = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(root);

    const rotatePoint = (
      px: number,
      py: number,
      pz: number,
      ax: number,
      ay: number
    ): [number, number, number] => {
      const cosY = Math.cos(ay);
      const sinY = Math.sin(ay);
      const x1 = px * cosY - pz * sinY;
      const z1 = pz * cosY + px * sinY;
      const cosX = Math.cos(ax);
      const sinX = Math.sin(ax);
      const y2 = py * cosX - z1 * sinX;
      const z2 = z1 * cosX + py * sinX;
      return [x1, y2, z2];
    };

    const projectRing = (
      cx: number,
      cy: number,
      radius: number,
      tiltZ: number,
      tiltX: number,
      fov: number,
      angle: number
    ) => {
      const rx = Math.cos(angle) * radius;
      const rz = Math.sin(angle) * radius;
      const y1 = -rz * Math.sin(tiltX);
      const z1 = rz * Math.cos(tiltX);
      const x2 = rx * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
      const y2 = y1 * Math.cos(tiltZ) + rx * Math.sin(tiltZ);
      const p = fov / (fov - z1);
      return { sx: cx + x2 * p, sy: cy + y2 * p, z: z1 };
    };

    const drawRingHalf = (
      cx: number,
      cy: number,
      radius: number,
      tiltZ: number,
      tiltX: number,
      fov: number,
      frontHalf: boolean,
      strokeStyle: string,
      lineWidth: number,
      glowBlur = 16
    ) => {
      const steps = 112;
      ctx.save();
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = strokeStyle;
      ctx.shadowColor = "#ffd98a";
      ctx.shadowBlur = glowBlur;
      let drawing = false;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const pt = projectRing(cx, cy, radius, tiltZ, tiltX, fov, (i / steps) * Math.PI * 2);
        if ((pt.z >= 0) !== frontHalf) {
          drawing = false;
          continue;
        }
        if (!drawing) {
          ctx.moveTo(pt.sx, pt.sy);
          drawing = true;
        } else {
          ctx.lineTo(pt.sx, pt.sy);
        }
      }
      ctx.stroke();
      ctx.restore();
    };

    const drawComet = (
      cx: number,
      cy: number,
      radius: number,
      tiltZ: number,
      tiltX: number,
      fov: number,
      angle: number
    ) => {
      for (let t = 0; t < 12; t++) {
        const pt = projectRing(cx, cy, radius, tiltZ, tiltX, fov, angle - t * 0.045);
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, Math.max(0.8, (1 - t / 12) * 3.4), 0, Math.PI * 2);
        ctx.fillStyle = t === 0 ? "#ffffff" : "#ffe6a7";
        ctx.globalAlpha = (1 - t / 12) * 0.9;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const renderFrame = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.41; // Positioned cleanly above the ZEVRA wordmark
      const sphereRadius = Math.min(width, height) * 0.285;
      const ringRadius = sphereRadius * 1.44;
      const fov = sphereRadius * 4.4;

      curTiltX += (targetTiltX - curTiltX) * 0.08;
      curTiltY += (targetTiltY - curTiltY) * 0.08;

      if (!isDragging && !prefersReduced) {
        velY = velY * 0.94 + 0.0032 * 0.06;
        velX *= 0.92;
        rotY += velY;
        rotX = Math.max(-0.9, Math.min(0.9, rotX + velX));
      }

      time += prefersReduced ? 0 : 0.016;
      const effX = rotX + curTiltX;
      const effY = rotY + curTiltY;

      const tiltZ = -0.24 + curTiltY * 0.08;
      const tiltX = 0.34 + curTiltX * 0.1;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // Warm golden volumetric aura
      const glow = ctx.createRadialGradient(cx, cy, sphereRadius * 0.1, cx, cy, sphereRadius * 1.7);
      glow.addColorStop(0, "rgba(255, 238, 190, 0.34)");
      glow.addColorStop(0.5, "rgba(215, 173, 98, 0.12)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, sphereRadius * 1.7, 0, Math.PI * 2);
      ctx.fill();

      // Back half of golden orbital ring
      drawRingHalf(cx, cy, ringRadius, tiltZ, tiltX, fov, false, "rgba(255, 217, 138, 0.36)", 1.7, 14);

      const projected: ProjectedVertex[] = vertices.map((v) => {
        const [rx, ry, rz] = rotatePoint(v.x, v.y, v.z, effX, effY);
        const zWorld = rz * sphereRadius;
        const scale = fov / (fov - zWorld);
        return {
          sx: cx + rx * sphereRadius * scale,
          sy: cy + ry * sphereRadius * scale,
          z: rz,
          isFlare: v.isFlare,
          isHeroFlare: v.isHeroFlare,
          phase: v.phase,
        };
      });

      const sortedEdges = edges
        .map(([a, b]) => ({ a, b, zAvg: (projected[a].z + projected[b].z) * 0.5 }))
        .sort((e1, e2) => e1.zAvg - e2.zAvg);

      // Sphere wireframe
      for (const edge of sortedEdges) {
        const p1 = projected[edge.a];
        const p2 = projected[edge.b];
        const depth = Math.max(0, Math.min(1, (edge.zAvg + 1) * 0.5));
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.strokeStyle = `rgba(255, 232, 175, ${0.12 + depth * 0.58})`;
        ctx.lineWidth = 0.6 + depth * 0.65;
        ctx.stroke();
      }

      // Outer golden rim
      ctx.beginPath();
      ctx.arc(cx, cy, sphereRadius * 1.01, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 230, 167, 0.26)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Star nodes + upper-right signature solar flare
      const sortedNodes = [...projected].sort((n1, n2) => n1.z - n2.z);
      ctx.save();
      ctx.shadowColor = "#ffd98a";
      for (const node of sortedNodes) {
        const depth = Math.max(0, Math.min(1, (node.z + 1) * 0.5));
        const alpha = 0.25 + depth * 0.75;
        const r = (1.1 + depth * 1.5) * (node.isFlare ? 1.3 : 1);
        ctx.shadowBlur = depth > 0.5 ? 10 : 0;
        ctx.beginPath();
        ctx.arc(node.sx, node.sy, r, 0, Math.PI * 2);
        ctx.fillStyle = depth > 0.65 ? `rgba(255, 248, 224, ${alpha})` : `rgba(215, 173, 98, ${alpha})`;
        ctx.fill();

        if ((node.isFlare || node.isHeroFlare) && depth > 0.45) {
          const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + node.phase);
          const arm = (node.isHeroFlare ? 12 + pulse * 6 : 5 + pulse * 4) * depth;
          ctx.strokeStyle = `rgba(255, 244, 210, ${(0.5 + pulse * 0.5) * depth})`;
          ctx.lineWidth = node.isHeroFlare ? 1.5 : 1;
          ctx.beginPath();
          ctx.moveTo(node.sx - arm, node.sy);
          ctx.lineTo(node.sx + arm, node.sy);
          ctx.moveTo(node.sx, node.sy - arm);
          ctx.lineTo(node.sx, node.sy + arm);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Front half of golden orbital ring + plasma comets
      drawRingHalf(cx, cy, ringRadius, tiltZ, tiltX, fov, true, "rgba(255, 217, 138, 0.28)", 6.5, 20);
      drawRingHalf(cx, cy, ringRadius, tiltZ, tiltX, fov, true, "rgba(255, 245, 214, 0.96)", 2.1, 14);
      drawComet(cx, cy, ringRadius, tiltZ, tiltX, fov, time * 1.15);
      drawComet(cx, cy, ringRadius, tiltZ, tiltX, fov, time * 1.15 + Math.PI);

      ctx.restore();
    };

    const loop = () => {
      if (!document.hidden && isInView) {
        renderFrame();
      }
      if (!prefersReduced) {
        rafId = requestAnimationFrame(loop);
      }
    };

    renderFrame();
    if (!prefersReduced) {
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      ro.disconnect();
      io.disconnect();
      if (rafId !== null) cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      root.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="zevra-logo-3d"
      role="img"
      aria-label="Interactive 3D animated ZEVRA emblem"
    >
      <canvas ref={canvasRef} className="zevra-logo-3d__canvas" />

      {/* Metallic ZEVRA Wordmark + 4-point Star inside A + Tagline */}
      <div className="zevra-logo-3d__wordwrap" aria-hidden="true">
        <svg className="zevra-logo-3d__wordmark" viewBox="0 0 380 68" fill="none">
          <defs>
            <linearGradient id="zevraMetalGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff4cf" />
              <stop offset="45%" stopColor="#d7ad62" />
              <stop offset="75%" stopColor="#f6dca6" />
              <stop offset="100%" stopColor="#8b6220" />
            </linearGradient>
          </defs>
          {/* Z */}
          <path
            d="M16 14 H62 L24 54 H64"
            stroke="url(#zevraMetalGold)"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* E */}
          <path
            d="M94 14 H134 M94 14 V54 H134 M94 34 H126"
            stroke="url(#zevraMetalGold)"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* V */}
          <path
            d="M160 14 L182 54 L204 14"
            stroke="url(#zevraMetalGold)"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* R */}
          <path
            d="M232 54 V14 H260 C272 14 276 22 276 26 C276 32 271 37 260 37 H232 M256 37 L276 54"
            stroke="url(#zevraMetalGold)"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* A */}
          <path
            d="M304 54 L328 14 L352 54"
            stroke="url(#zevraMetalGold)"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* 4-point Star inside A */}
          <path
            d="M328 32 L330.6 39.4 L338 42 L330.6 44.6 L328 52 L325.4 44.6 L318 42 L325.4 39.4 Z"
            fill="#fff4cf"
          />
        </svg>

        <div className="zevra-logo-3d__tagline">
          <span className="zevra-logo-3d__line" />
          <span>WHERE INTELLIGENCE EVOLVES</span>
          <span className="zevra-logo-3d__line" />
        </div>
      </div>
    </div>
  );
}
