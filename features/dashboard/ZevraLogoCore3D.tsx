'use client';

import { useEffect, useRef } from 'react';

interface ZevraLogoCore3DProps {
  activeStageIndex?: number;
  accentColor?: string;
  spinBoost?: boolean;
  onCoreClick?: () => void;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
  isFlare: boolean;
  phase: number;
}

interface StardustMote {
  radiusMul: number;
  angle: number;
  speed: number;
  yOffset: number;
  size: number;
  phase: number;
}

interface ProjectedVertex {
  sx: number;
  sy: number;
  z: number;
  scale: number;
  isFlare: boolean;
  phase: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [91, 162, 255];
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return [91, 162, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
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
      isFlare: i % 9 === 1,
      phase: (i * 0.67) % (Math.PI * 2),
    });
  }

  // Connect <= 5 nearest neighbors per node for a rich geodesic lattice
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
      if (d < 0.42 * 0.42) {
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

function buildStardust(count: number): StardustMote[] {
  return Array.from({ length: count }, (_, i) => ({
    radiusMul: 1.06 + ((i * 37) % 100) / 170,
    angle: (i * 2.39996) % (Math.PI * 2),
    speed: 0.18 + ((i * 19) % 100) / 380,
    yOffset: (((i * 53) % 100) / 100 - 0.5) * 1.15,
    size: 0.8 + ((i * 29) % 100) / 65,
    phase: i * 0.5,
  }));
}

export default function ZevraLogoCore3D({
  activeStageIndex = 0,
  accentColor = '#5ba2ff',
  spinBoost = false,
  onCoreClick,
}: ZevraLogoCore3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const stageRef = useRef(activeStageIndex);
  const accentRef = useRef(accentColor);
  const boostRef = useRef(spinBoost);
  const waveRef = useRef(0);
  const shockwaveRef = useRef(0);
  const onCoreClickRef = useRef(onCoreClick);

  useEffect(() => {
    onCoreClickRef.current = onCoreClick;
  }, [onCoreClick]);

  useEffect(() => {
    stageRef.current = activeStageIndex;
    waveRef.current = 1;
  }, [activeStageIndex]);

  useEffect(() => {
    accentRef.current = accentColor;
  }, [accentColor]);

  useEffect(() => {
    boostRef.current = spinBoost;
  }, [spinBoost]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { vertices, edges } = buildFibonacciSphere(110);
    const stardust = buildStardust(55);
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = 340;
    let height = 340;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(200, Math.floor(rect.width));
      height = Math.max(200, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rotY = 0.42;
    let rotX = 0.24;
    let velY = 0.0038;
    let velX = 0;
    let targetTiltX = 0;
    let targetTiltY = 0;
    let curTiltX = 0;
    let curTiltY = 0;
    let time = 0;
    let rafId: number | null = null;

    // Drag vs. click tracking (< 6px = click, >= 6px = drag-to-spin)
    let isDragging = false;
    let pointerStartX = 0;
    let pointerStartY = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let totalTravel = 0;

    const handlePointerDown = (e: PointerEvent) => {
      isDragging = true;
      pointerStartX = e.clientX;
      pointerStartY = e.clientY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      totalTravel = 0;
      canvas.setPointerCapture?.(e.pointerId);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        targetTiltY = nx * 0.3;
        targetTiltX = ny * 0.24;
      }

      if (!isDragging) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      totalTravel += Math.hypot(dx, dy);
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;

      velY = dx * 0.008;
      velX = dy * 0.008;
      rotY += velY;
      rotX = Math.max(-1.1, Math.min(1.1, rotX + velX));
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      const moved = Math.max(
        totalTravel,
        Math.hypot(e.clientX - pointerStartX, e.clientY - pointerStartY)
      );
      if (moved < 6) {
        shockwaveRef.current = 1;
        waveRef.current = 1;
        if (onCoreClickRef.current) {
          onCoreClickRef.current();
        } else {
          window.dispatchEvent(new CustomEvent('zevra:open-command'));
        }
      }
    };

    const handlePointerLeave = () => {
      targetTiltX = 0;
      targetTiltY = 0;
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    container.addEventListener('pointerleave', handlePointerLeave);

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

    const projectRingPoint = (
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

    const drawRingSegment = (
      cx: number,
      cy: number,
      radius: number,
      tiltZ: number,
      tiltX: number,
      fov: number,
      frontHalf: boolean,
      strokeStyle: string | CanvasGradient,
      lineWidth: number,
      glowColor?: string,
      glowBlur = 18
    ) => {
      const steps = 112;
      ctx.save();
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = strokeStyle;
      if (glowColor) {
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = glowBlur;
      }

      let drawing = false;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const pt = projectRingPoint(cx, cy, radius, tiltZ, tiltX, fov, a);
        const isFront = pt.z >= 0;
        if (isFront !== frontHalf) {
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
      angle: number,
      color: string
    ) => {
      for (let t = 0; t < 12; t++) {
        const a = angle - t * 0.05;
        const pt = projectRingPoint(cx, cy, radius, tiltZ, tiltX, fov, a);
        const alpha = (1 - t / 12) * 0.92;
        const r = Math.max(0.9, (1 - t / 12) * 3.8);

        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, r, 0, Math.PI * 2);
        ctx.fillStyle = t === 0 ? '#ffffff' : color;
        ctx.globalAlpha = alpha;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const renderFrame = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const sphereRadius = Math.min(width, height) * 0.27;
      const goldRingRadius = sphereRadius * 1.44;
      const sapphireRingRadius = sphereRadius * 1.58;
      const fov = sphereRadius * 4.4;

      const [ar, ag, ab] = hexToRgb(accentRef.current);

      curTiltX += (targetTiltX - curTiltX) * 0.08;
      curTiltY += (targetTiltY - curTiltY) * 0.08;

      if (!isDragging && !prefersReduced) {
        const baseSpeed = boostRef.current ? 0.0095 : 0.0034;
        const waveBoost = waveRef.current * 0.0085;
        velY = velY * 0.94 + (baseSpeed + waveBoost) * 0.06;
        velX *= 0.92;
        rotY += velY;
        rotX = Math.max(-0.9, Math.min(0.9, rotX + velX));
      }

      waveRef.current = Math.max(0, waveRef.current - 0.02);
      shockwaveRef.current = Math.max(0, shockwaveRef.current - 0.025);
      time += prefersReduced ? 0 : 0.016 + waveRef.current * 0.02;

      const effectiveRotX = rotX + curTiltX;
      const effectiveRotY = rotY + curTiltY;

      const goldTiltZ = -0.26 + curTiltY * 0.1;
      const goldTiltX = 0.34 + curTiltX * 0.12;
      const blueTiltZ = 0.22 - curTiltY * 0.08;
      const blueTiltX = 0.42 - curTiltX * 0.1;

      // Volumetric Inner Core Glow (additive)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const innerGlow = ctx.createRadialGradient(
        cx,
        cy,
        sphereRadius * 0.05,
        cx,
        cy,
        sphereRadius * 1.65
      );
      innerGlow.addColorStop(0, `rgba(255, 240, 195, ${0.42 + waveRef.current * 0.16})`);
      innerGlow.addColorStop(0.45, `rgba(215, 173, 98, ${0.18 + waveRef.current * 0.1})`);
      innerGlow.addColorStop(0.75, `rgba(${ar}, ${ag}, ${ab}, 0.12)`);
      innerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = innerGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, sphereRadius * 1.65, 0, Math.PI * 2);
      ctx.fill();

      // Click shockwave
      if (shockwaveRef.current > 0) {
        const progress = 1 - shockwaveRef.current;
        const swRadius = sphereRadius * (0.85 + progress * 1.45);
        ctx.beginPath();
        ctx.arc(cx, cy, swRadius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 236, 179, ${shockwaveRef.current * 0.8})`;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      // PASS 1: Back half of tilted rings
      drawRingSegment(
        cx,
        cy,
        sapphireRingRadius,
        blueTiltZ,
        blueTiltX,
        fov,
        false,
        'rgba(91, 162, 255, 0.36)',
        2.0,
        '#4f8cff',
        18
      );
      drawRingSegment(
        cx,
        cy,
        goldRingRadius,
        goldTiltZ,
        goldTiltX,
        fov,
        false,
        'rgba(255, 217, 138, 0.36)',
        1.8,
        '#ffd98a',
        16
      );

      // Project 110 Fibonacci sphere vertices
      const projected: ProjectedVertex[] = vertices.map((v) => {
        const [rx, ry, rz] = rotatePoint(v.x, v.y, v.z, effectiveRotX, effectiveRotY);
        const zWorld = rz * sphereRadius;
        const scale = fov / (fov - zWorld);
        return {
          sx: cx + rx * sphereRadius * scale,
          sy: cy + ry * sphereRadius * scale,
          z: rz,
          scale,
          isFlare: v.isFlare,
          phase: v.phase,
        };
      });

      const sortedEdges = edges
        .map(([a, b]) => ({
          a,
          b,
          zAvg: (projected[a].z + projected[b].z) * 0.5,
        }))
        .sort((e1, e2) => e1.zAvg - e2.zAvg);

      // PASS 2: Back sphere edges
      for (const edge of sortedEdges) {
        if (edge.zAvg >= 0) continue;
        const p1 = projected[edge.a];
        const p2 = projected[edge.b];
        const depth = Math.max(0, (edge.zAvg + 1) * 0.5);
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.strokeStyle = `rgba(215, 173, 98, ${0.12 + depth * 0.24})`;
        ctx.lineWidth = 0.65;
        ctx.stroke();
      }

      // Crisp Golden Rim Halo around sphere circumference
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, sphereRadius * 1.01, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 230, 167, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.shadowColor = '#ffd98a';
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.restore();

      // Flickering solar energy wisps around sphere edge
      for (let w = 0; w < 14; w++) {
        const baseA = (w / 14) * Math.PI * 2 + time * 0.25;
        const flicker = 0.4 + 0.6 * Math.sin(time * 3.1 + w * 1.7);
        const rIn = sphereRadius * 0.98;
        const rOut = sphereRadius * (1.06 + flicker * 0.08);
        ctx.beginPath();
        ctx.arc(cx, cy, (rIn + rOut) * 0.5, baseA - 0.08, baseA + 0.08);
        ctx.strokeStyle = `rgba(255, 230, 167, ${0.18 + flicker * 0.35})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // PASS 3: Front sphere edges
      for (const edge of sortedEdges) {
        if (edge.zAvg < 0) continue;
        const p1 = projected[edge.a];
        const p2 = projected[edge.b];
        const depth = Math.min(1, (edge.zAvg + 1) * 0.5);
        const alpha = 0.28 + depth * 0.55 + waveRef.current * 0.2;
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.strokeStyle = `rgba(255, 236, 186, ${Math.min(0.95, alpha)})`;
        ctx.lineWidth = 0.75 + depth * 0.75;
        ctx.stroke();
      }

      // Sphere star nodes
      const sortedNodes = [...projected].sort((n1, n2) => n1.z - n2.z);
      ctx.save();
      ctx.shadowColor = '#f6d58e';
      for (const node of sortedNodes) {
        const depth = Math.max(0, Math.min(1, (node.z + 1) * 0.5));
        const alpha = 0.24 + depth * 0.76;
        const r = (1.1 + depth * 1.5) * (node.isFlare ? 1.28 : 1);
        ctx.shadowBlur = depth > 0.5 ? 10 : 0;
        ctx.beginPath();
        ctx.arc(node.sx, node.sy, r, 0, Math.PI * 2);
        ctx.fillStyle =
          depth > 0.65
            ? `rgba(255, 248, 224, ${alpha})`
            : `rgba(215, 173, 98, ${alpha})`;
        ctx.fill();

        if (node.isFlare && depth > 0.45) {
          const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + node.phase);
          const arm = (5 + pulse * 5 + waveRef.current * 4) * depth;
          ctx.strokeStyle = `rgba(255, 244, 210, ${(0.45 + pulse * 0.55) * depth})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(node.sx - arm, node.sy);
          ctx.lineTo(node.sx + arm, node.sy);
          ctx.moveTo(node.sx, node.sy - arm);
          ctx.lineTo(node.sx, node.sy + arm);
          ctx.stroke();
        }
      }
      ctx.restore();

      // ~55 Orbiting golden stardust motes
      for (const m of stardust) {
        const a = m.angle + time * m.speed;
        const mx = cx + Math.cos(a) * sphereRadius * m.radiusMul;
        const my = cy + Math.sin(a) * sphereRadius * 0.48 + m.yOffset * sphereRadius * 0.65;
        const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2 + m.phase));
        ctx.beginPath();
        ctx.arc(mx, my, m.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 230, 167, ${alpha})`;
        ctx.fill();
      }

      // PASS 4: Front half of tilted rings (neon bloom + crisp core + 3 plasma comets)
      drawRingSegment(
        cx,
        cy,
        sapphireRingRadius,
        blueTiltZ,
        blueTiltX,
        fov,
        true,
        'rgba(91, 162, 255, 0.28)',
        7,
        '#4f8cff',
        20
      );
      drawRingSegment(
        cx,
        cy,
        sapphireRingRadius,
        blueTiltZ,
        blueTiltX,
        fov,
        true,
        'rgba(180, 220, 255, 0.92)',
        2.1,
        '#5ba2ff',
        14
      );

      drawRingSegment(
        cx,
        cy,
        goldRingRadius,
        goldTiltZ,
        goldTiltX,
        fov,
        true,
        'rgba(255, 217, 138, 0.28)',
        7,
        '#ffd98a',
        20
      );
      drawRingSegment(
        cx,
        cy,
        goldRingRadius,
        goldTiltZ,
        goldTiltX,
        fov,
        true,
        'rgba(255, 245, 214, 0.96)',
        2.2,
        '#ffd98a',
        14
      );

      // 3 bright plasma flare comets gliding around the orbits
      drawComet(cx, cy, goldRingRadius, goldTiltZ, goldTiltX, fov, time * 1.15, '#ffe6a7');
      drawComet(
        cx,
        cy,
        goldRingRadius,
        goldTiltZ,
        goldTiltX,
        fov,
        time * 1.15 + Math.PI,
        '#f3d69b'
      );
      drawComet(
        cx,
        cy,
        sapphireRingRadius,
        blueTiltZ,
        blueTiltX,
        fov,
        -time * 0.95 + 1.2,
        '#7ec0ff'
      );

      ctx.restore();
    };

    const loop = () => {
      if (!document.hidden) {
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

    const handleVisibility = () => {
      if (!document.hidden && !prefersReduced && rafId === null) {
        rafId = requestAnimationFrame(loop);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      ro.disconnect();
      if (rafId !== null) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      container.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, []);

  return (
    <div ref={containerRef} className="zd-core-canvas-wrap">
      <canvas
        ref={canvasRef}
        className="zd-core-canvas"
        role="button"
        tabIndex={0}
        aria-label="Interactive 3D ZEVRA Intelligence Core. Drag to spin or click to open command palette."
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (onCoreClick) onCoreClick();
            else window.dispatchEvent(new CustomEvent('zevra:open-command'));
          }
        }}
      />
    </div>
  );
}
