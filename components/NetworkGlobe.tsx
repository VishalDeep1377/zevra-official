"use client";

import { useEffect, useRef, useState } from "react";
import "./NetworkGlobe.css";

interface Point3D {
  x: number;
  y: number;
  z: number;
  id: number;
}

interface Edge {
  p1: number;
  p2: number;
}

interface Pulse {
  edgeIndex: number;
  progress: number;
  speed: number;
  color: string;
}

interface HubNode {
  x: number;
  y: number;
  z: number;
  label: string;
  tag: string;
  color: string;
}

interface NetworkGlobeProps {
  className?: string;
  size?: number; // base sphere radius in pixels (default: 230)
  autoRotateSpeed?: number;
  interactive?: boolean;
}

export default function NetworkGlobe({
  className = "",
  size = 220,
  autoRotateSpeed = 0.003,
  interactive = true,
}: NetworkGlobeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeDeploy, setActiveDeploy] = useState<string>("Deploying neural mesh · 38 regions active");

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let isVisible = false;

    // 1. Generate Fibonacci sphere vertices
    const numPoints = 160;
    const points: Point3D[] = [];
    const phi = Math.PI * (3 - Math.sqrt(5)); // Golden angle

    for (let i = 0; i < numPoints; i++) {
      const y = 1 - (i / (numPoints - 1)) * 2;
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = phi * i;
      const x = Math.cos(theta) * radiusAtY;
      const z = Math.sin(theta) * radiusAtY;
      points.push({ x, y, z, id: i });
    }

    // 2. Build network edges between close neighbors
    const edges: Edge[] = [];
    const maxDist = 0.38;
    const maxDistSq = maxDist * maxDist;

    for (let i = 0; i < points.length; i++) {
      let connections = 0;
      for (let j = i + 1; j < points.length; j++) {
        const dx = points[i].x - points[j].x;
        const dy = points[i].y - points[j].y;
        const dz = points[i].z - points[j].z;
        const distSq = dx * dx + dy * dy + dz * dz;

        if (distSq < maxDistSq && connections < 4) {
          edges.push({ p1: i, p2: j });
          connections++;
        }
      }
    }

    // 3. Define key hub locations with labels
    const hubs: HubNode[] = [
      { x: 0.22, y: 0.35, z: 0.91, label: "SRMIST KTR", tag: "Main Hub · 0ms", color: "#4f8cff" },
      { x: -0.72, y: 0.52, z: 0.46, label: "AI & Neural Labs", tag: "Active · 14ms", color: "#38bdf8" },
      { x: 0.58, y: -0.38, z: 0.72, label: "Global Sync", tag: "38 Regions", color: "#d7ad62" },
      { x: -0.35, y: -0.65, z: 0.67, label: "Open Source Grid", tag: "Live", color: "#a5d8ff" },
      { x: 0.88, y: 0.25, z: -0.4, label: "Cloud Node", tag: "Connected", color: "#8be0a4" },
    ];

    // Normalize hub vectors to sphere surface
    hubs.forEach((h) => {
      const len = Math.hypot(h.x, h.y, h.z);
      h.x /= len;
      h.y /= len;
      h.z /= len;
    });

    // 4. Initialize traveling deploy pulses
    const numPulses = 14;
    const pulses: Pulse[] = [];
    for (let i = 0; i < numPulses; i++) {
      pulses.push({
        edgeIndex: Math.floor(Math.random() * edges.length),
        progress: Math.random(),
        speed: 0.006 + Math.random() * 0.008,
        color: i % 3 === 0 ? "#f3d69b" : i % 2 === 0 ? "#38bdf8" : "#ffffff",
      });
    }

    // 5. Rotation state and drag mechanics
    let rotX = 0.25;
    let rotY = 0;
    let velX = 0;
    let velY = autoRotateSpeed;
    let isDragging = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let width = container.clientWidth || 500;
    let height = container.clientHeight || 500;
    let dpr = window.devicePixelRatio || 1;

    const resize = () => {
      if (!container || !canvas) return;
      width = container.clientWidth || 500;
      height = container.clientHeight || 500;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    // Mouse & Touch interaction
    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      isDragging = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      velX = 0;
      velY = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;

      rotY += dx * 0.006;
      rotX += dy * 0.006;
      velY = dx * 0.003;
      velX = dy * 0.003;
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    if (interactive) {
      container.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
    }

    // Main render loop
    let lastTime = performance.now();
    let pulseCycleTimer = 0;

    const render = (now: number) => {
      if (!isVisible) return;

      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      // Update rotation
      if (!isDragging) {
        velY = velY * 0.95 + autoRotateSpeed * 0.05;
        velX *= 0.95;
        rotY += velY;
        rotX += velX;
      }
      rotX = Math.max(-1.1, Math.min(1.1, rotX)); // Clamp tilt

      // Update deploy status periodically
      pulseCycleTimer += dt;
      if (pulseCycleTimer > 4) {
        pulseCycleTimer = 0;
        const regions = [
          "Deploying neural mesh · 38 regions active",
          "Synchronizing SRMIST KTR node · Latency < 1ms",
          "Routing AI model weights across edge clusters",
          "Broadcasting club telemetry to global contributors",
        ];
        setActiveDeploy(regions[Math.floor(Math.random() * regions.length)]);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const globeRadius = Math.min(width, height) * 0.42;
      const cameraDistance = 2.8;

      // Draw celestial atmospheric glow behind globe
      const halo = ctx.createRadialGradient(cx, cy, globeRadius * 0.2, cx, cy, globeRadius * 1.45);
      halo.addColorStop(0, "rgba(79, 140, 255, 0.22)");
      halo.addColorStop(0.4, "rgba(56, 189, 248, 0.08)");
      halo.addColorStop(0.7, "rgba(7, 13, 28, 0.35)");
      halo.addColorStop(1, "rgba(7, 13, 28, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, globeRadius * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Pre-calculate 3D rotations for all vertices
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const projectedPoints: { x: number; y: number; z: number; visible: boolean; alpha: number }[] = [];

      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        // Rotate around Y
        const x1 = p.x * cosY - p.z * sinY;
        const z1 = p.z * cosY + p.x * sinY;
        // Rotate around X
        const y2 = p.y * cosX - z1 * sinX;
        const z2 = z1 * cosX + p.y * sinX;

        // Perspective scale: negative z2 is facing viewer
        const pers = cameraDistance / (cameraDistance - z2);
        const px = cx + x1 * globeRadius * pers;
        const py = cy + y2 * globeRadius * pers;
        const isFront = z2 > -0.2;
        const alpha = Math.max(0.08, Math.min(1, (z2 + 1) / 1.6));

        projectedPoints.push({ x: px, y: py, z: z2, visible: isFront, alpha });
      }

      // Draw network lines (back lines dimmer, front lines sharper)
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        const p1 = projectedPoints[e.p1];
        const p2 = projectedPoints[e.p2];

        const avgAlpha = (p1.alpha + p2.alpha) * 0.5;
        const isFront = p1.z > 0 || p2.z > 0;

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);

        if (isFront) {
          ctx.strokeStyle = `rgba(165, 216, 255, ${avgAlpha * 0.42})`;
          ctx.lineWidth = 1.1;
        } else {
          ctx.strokeStyle = `rgba(79, 140, 255, ${avgAlpha * 0.16})`;
          ctx.lineWidth = 0.6;
        }
        ctx.stroke();
      }

      // Draw deploy pulses traveling along edges
      for (let i = 0; i < pulses.length; i++) {
        const pulse = pulses[i];
        pulse.progress += pulse.speed;
        if (pulse.progress >= 1) {
          pulse.progress = 0;
          pulse.edgeIndex = Math.floor(Math.random() * edges.length);
        }

        const e = edges[pulse.edgeIndex];
        const p1 = projectedPoints[e.p1];
        const p2 = projectedPoints[e.p2];

        // Only render pulse if somewhat front-facing
        if (p1.z > -0.3 || p2.z > -0.3) {
          const t = pulse.progress;
          const px = p1.x + (p2.x - p1.x) * t;
          const py = p1.y + (p2.y - p1.y) * t;

          ctx.fillStyle = pulse.color;
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();

          // Pulse glow
          ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
          ctx.beginPath();
          ctx.arc(px, py, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw nodes
      for (let i = 0; i < projectedPoints.length; i++) {
        const p = projectedPoints[i];
        const isFront = p.z > 0;
        const r = isFront ? 2.4 : 1.2;

        ctx.fillStyle = isFront
          ? `rgba(246, 248, 255, ${p.alpha * 0.95})`
          : `rgba(79, 140, 255, ${p.alpha * 0.4})`;

        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Hubs with holographic tags
      for (let i = 0; i < hubs.length; i++) {
        const h = hubs[i];
        // Rotate hub coordinate
        const x1 = h.x * cosY - h.z * sinY;
        const z1 = h.z * cosY + h.x * sinY;
        const y2 = h.y * cosX - z1 * sinX;
        const z2 = z1 * cosX + h.y * sinX;

        // Render hub if facing front
        if (z2 > 0.05) {
          const pers = cameraDistance / (cameraDistance - z2);
          const hx = cx + x1 * globeRadius * pers;
          const hy = cy + y2 * globeRadius * pers;

          // Beacon core
          ctx.fillStyle = h.color;
          ctx.beginPath();
          ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
          ctx.fill();

          // Beacon pulsing ring
          const ringRad = 7 + Math.sin(now * 0.005 + i) * 3;
          ctx.strokeStyle = h.color;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(hx, hy, ringRad, 0, Math.PI * 2);
          ctx.stroke();

          // Beacon leader line and tag
          const labelX = hx + 18;
          const labelY = hy - 14;

          ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(labelX - 4, labelY);
          ctx.lineTo(labelX + 80, labelY);
          ctx.stroke();

          // Tag text
          ctx.font = '600 11px "Geist Mono", monospace, sans-serif';
          ctx.fillStyle = "#ffffff";
          ctx.fillText(h.label, labelX, labelY - 4);

          ctx.font = '500 9px "Geist Mono", monospace, sans-serif';
          ctx.fillStyle = h.color;
          ctx.fillText(h.tag, labelX, labelY + 11);
        }
      }

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    // IntersectionObserver for performance
    const observer = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      if (isVisible) {
        lastTime = performance.now();
        animId = requestAnimationFrame(render);
      } else {
        cancelAnimationFrame(animId);
      }
    });

    observer.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      observer.disconnect();
      resizeObserver.disconnect();
      if (interactive) {
        container.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
      }
    };
  }, [interactive, autoRotateSpeed]);

  return (
    <div ref={containerRef} className={`network-globe-container ${className}`}>
      <canvas ref={canvasRef} className="network-globe-canvas" aria-hidden="true" />
      <div className="network-globe-status">
        <span className="network-globe-status-dot" />
        <span className="network-globe-status-text">{activeDeploy}</span>
      </div>
    </div>
  );
}
