"use client";

/**
 * InaugurationReveal
 * ------------------------------------------------------------------
 * A self-contained landing-page section:
 *   1. A real-time three.js velvet stage curtain (shader-based folds + gold-trimmed valance)
 *   2. The visitor opens it by TAP / CLICK or by DRAGGING the curtains apart
 *   3. The stage is revealed, then scrolling unfurls the 3D parallax inauguration gallery
 *      (GSAP ScrollTrigger pinned + scrubbed, Lenis smooth scroll while the section is on screen)
 *   4. Scrolling on continues into the rest of your page ("Crafted with purpose." etc.)
 *
 * Install:  npm i three gsap lenis   (and: npm i -D @types/three)
 * Usage:    <InaugurationReveal />   <- place it right above your "Crafted with purpose." section
 *
 * It touches NOTHING outside its own <section>. No global CSS, no changes to other components.
 */

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import styles from "./InaugurationReveal.module.css";

// ---------------------------------------------------------------------------
// Default gallery images (replace with your own inauguration photos via the `images` prop)
// ---------------------------------------------------------------------------
const DEFAULT_IMAGES = [
  "https://cdn.21st.dev/assets/mirror/a9/a9c2900d44fe6288b344f447cb12a05f7e64c439479a8ccb977d3b20eb371156.jpg",
  "https://cdn.21st.dev/assets/mirror/29/29cf6ad39eb198c05b8d915fca0becfd3d270d510d32eaec1b886c426c681c67.jpg",
  "https://cdn.21st.dev/assets/mirror/61/6154958e9df110914005256ff2319d43a2c2e0fc8bb54e9f8bce7b91fdce5df1.jpg",
  "https://cdn.21st.dev/assets/mirror/6d/6db92aff3c02cce69e2c672a6dd4e99cbf5c55d68fbf08c460527e6c7c5b64ba.jpg",
  "https://cdn.21st.dev/assets/mirror/42/42ad2d0680dba697d578434e5af5620c7ab1c7c55bc36cec3b55eec8b7a79cbf.jpg",
  "https://cdn.21st.dev/assets/mirror/cd/cd3dc09b1bbed97cfc879e2c5e62fdbc68dc4070b6105e476410d70e31d1e459.jpg",
  "https://cdn.21st.dev/assets/mirror/02/0232d63e3e0cb8d3599a77e29f87f8ec4b9fadfd031592296b3f19a730a5348c.jpg",
  "https://cdn.21st.dev/assets/mirror/56/562b212caa6ec06d8b0b313660dac6aa0bbfb729092cc4f16d04558a319af6b1.jpg",
  "https://cdn.21st.dev/assets/mirror/02/02cbcd62720734d469f2ea8e5ed7a212e18cb05e73457445b4d755ad0ae1fcd8.jpg",
  "https://images.unsplash.com/photo-1550614000-4b95d4ed798a?auto=format&fit=crop&w=600&q=80",
  "https://cdn.21st.dev/assets/mirror/c4/c42df7c9c444a1189dad0570c0d01986454cd6a10eaf253a9ab40eb921a5bae5.jpg",
  "https://cdn.21st.dev/assets/mirror/27/275fbf3f84c5258c7a8235a8a47022f847d0f408c950288c532aefa83d072a2c.jpg",
  "https://cdn.21st.dev/assets/mirror/7e/7e2fb073870b2f578a37a693b1e0c9402a98201149509b54da2f86a2ee6abf5e.jpg",
  "https://cdn.21st.dev/assets/mirror/3d/3d74651780292fb5a2ba23e525d9d09860bb83fbfafc7ede17b8e3662d7b1022.jpg",
];

// ---------------------------------------------------------------------------
// Curtain shaders
// ---------------------------------------------------------------------------
const VERTEX = /* glsl */ `
uniform float uOpen;
uniform float uExit;
uniform float uHalf;
uniform float uTime;
uniform float uSide;     // -1 left curtain, +1 right curtain
uniform float uValance;  // 1 = top valance
uniform float uFolds;
varying vec2 vUv;
varying float vSlope;
varying float vFold;
varying vec2 vWorld;

void main() {
  vUv = uv;
  vec3 p = position;
  const float TAU = 6.2831853;

  if (uValance > 0.5) {
    float ph = uv.x * uFolds * TAU;
    p.z += sin(ph) * 0.03 + 0.2;
    p.y += uExit * 0.7;
    vSlope = cos(ph) * 0.03 * uFolds * TAU / (uHalf * 2.0);
    vFold = sin(ph);
    vWorld = (modelMatrix * vec4(p, 1.0)).xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    return;
  }

  // u: 0 at the outer screen edge -> 1 at the centre seam
  float u = uSide < 0.0 ? uv.x : 1.0 - uv.x;
  float gather = 1.0 - uOpen * 0.82;
  float ph = u * uFolds * TAU;
  float amp = mix(0.04, 0.15, uOpen);
  float hem = 1.0 - uv.y;

  float x = uSide * uHalf - uSide * u * uHalf * gather;
  x += uSide * uExit * uHalf * 0.75;
  x += sin(uTime * 0.9 + u * 4.0) * 0.006 * hem * (0.4 + uOpen);

  p.x = x;
  p.z = sin(ph) * amp + hem * sin(uTime * 0.7 + u * 5.0) * 0.01;

  vSlope = cos(ph) * amp * uFolds * TAU / (uHalf * gather);
  vFold = sin(ph);
  vWorld = vec2(p.x, p.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 uLight;
uniform float uValance;
uniform float uArcs;
varying vec2 vUv;
varying float vSlope;
varying float vFold;
varying vec2 vWorld;

void main() {
  float edge = 0.0;
  if (uValance > 0.5) {
    float k = abs(fract(vUv.x * uArcs) - 0.5) * 2.0;
    edge = 0.62 * k * k;
    if (vUv.y < edge) discard;
  }

  vec3 n = normalize(vec3(-vSlope * 0.5, 0.0, 1.0));
  vec3 L = normalize(vec3(uLight.x * 0.8, 0.25, 1.0));
  float diff = max(dot(n, L), 0.0);
  float fold = vFold * 0.5 + 0.5;

  vec3 deep = vec3(0.26, 0.0, 0.012);
  vec3 mid  = vec3(0.66, 0.015, 0.035);
  vec3 hi   = vec3(0.97, 0.13, 0.11);

  float t = clamp(diff * 0.75 + fold * 0.35 - 0.25, 0.0, 1.0);
  vec3 col = mix(deep, mid, smoothstep(0.0, 0.65, t));
  col = mix(col, hi, smoothstep(0.7, 1.0, t) * 0.8);
  col += vec3(0.30, 0.05, 0.04) * pow(diff, 8.0) * 0.35; // satin sheen

  // stage-light vignette
  float d = length(vec2(vWorld.x * 0.55, vWorld.y * 0.75 - 0.2));
  col *= mix(1.0, 0.4, smoothstep(0.35, 1.5, d));

  if (uValance < 0.5) {
    col *= 0.55 + 0.45 * smoothstep(0.0, 0.08, vUv.y); // heavy hem
  } else {
    float g = smoothstep(0.035, 0.0, vUv.y - edge);    // gold trim
    col = mix(col, vec3(0.83, 0.64, 0.28), g);
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const ImageCard = ({ src }: { src: string }) => (
  <div className={styles.card}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img
      src={src}
      alt="Club inauguration moment"
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={(e) => {
        // hide broken images instead of showing a dark box with alt text
        const el = e.currentTarget.parentElement;
        if (el) el.style.display = "none";
      }}
      className={styles.cardImg}
    />
  </div>
);

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export interface InaugurationRevealProps {
  images?: string[];
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  openLabel?: string;
  hint?: string;
  cue?: string;
  endLabel?: string;
  /** Set to false if your app already runs its own Lenis instance. */
  useLenis?: boolean;
}

export default function InaugurationReveal({
  images = DEFAULT_IMAGES,
  eyebrow = "ZEVRA · AI CLUB",
  title = "The Inauguration",
  subtitle = "Where intelligence evolves — relive the moments from our inauguration.",
  openLabel = "Open",
  hint = "Tap or drag the curtain apart",
  cue = "Scroll to explore",
  endLabel = "Keep scrolling",
  useLenis = true,
}: InaugurationRevealProps) {
  const outerRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const titleRevealRef = useRef<HTMLDivElement>(null);
  const titleScrollRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const actions = useRef({ open: () => {}, skip: () => {} });

  const columns = useMemo(() => {
    const cols = [0, 1, 2, 3].map((c) => images.filter((_, i) => i % 4 === c));
    return cols.map((base) => [...base, ...base]);
  }, [images]);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    // Ensure html { scroll-behavior: smooth; } never fights ScrollTrigger lock
    const prevScrollBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = "auto";

    const outer = outerRef.current!;
    const stage = stageRef.current!;
    const canvas = canvasRef.current!;
    const overlay = overlayRef.current!;
    const backdrop = backdropRef.current!;
    const frame = frameRef.current!;
    const grid = gridRef.current!;
    const titleReveal = titleRevealRef.current!;
    const titleScroll = titleScrollRef.current!;
    const hintEl = hintRef.current!;
    const cueEl = cueRef.current!;
    const endEl = endRef.current!;
    const cols = Array.from(grid.querySelectorAll<HTMLElement>("[data-col]"));

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // ------------------------------------------------------------------ three.js
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);

    const shared = {
      uOpen: { value: 0 },
      uExit: { value: 0 },
      uHalf: { value: 1 },
      uTime: { value: 0 },
      uLight: { value: new THREE.Vector2(0, 0) },
    };
    const makeMaterial = (side: number, valance: boolean) =>
      new THREE.ShaderMaterial({
        uniforms: {
          ...shared,
          uSide: { value: side },
          uValance: { value: valance ? 1 : 0 },
          uFolds: { value: valance ? 16 : 11 },
          uArcs: { value: 4 },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        side: THREE.DoubleSide,
      });

    const sideGeo = new THREE.PlaneGeometry(1, 2, 260, 1);
    const VAL_H = 0.3;
    const valGeo = new THREE.PlaneGeometry(2, VAL_H, 160, 1);
    const leftMat = makeMaterial(-1, false);
    const rightMat = makeMaterial(1, false);
    const valMat = makeMaterial(0, true);
    const left = new THREE.Mesh(sideGeo, leftMat);
    const right = new THREE.Mesh(sideGeo, rightMat);
    const valance = new THREE.Mesh(valGeo, valMat);
    valance.position.y = 1 - VAL_H / 2;
    left.frustumCulled = right.frustumCulled = valance.frustumCulled = false;
    scene.add(left, right, valance);

    const resize = () => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      const aspect = w / h;
      camera.left = -aspect;
      camera.right = aspect;
      camera.top = 1;
      camera.bottom = -1;
      camera.updateProjectionMatrix();
      shared.uHalf.value = aspect;
      valance.scale.x = aspect;
      renderer.render(scene, camera);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    resize();

    // soft light that follows the pointer
    const lightTarget = new THREE.Vector2(0, 0);
    const onPointerMoveLight = (e: PointerEvent) => {
      const r = stage.getBoundingClientRect();
      lightTarget.set(((e.clientX - r.left) / r.width - 0.5) * 2, 0);
    };
    stage.addEventListener("pointermove", onPointerMoveLight);

    let visible = false;
    const tick = (time: number) => {
      if (!visible) return;
      shared.uTime.value = time;
      shared.uLight.value.lerp(lightTarget, 0.06);
      renderer.render(scene, camera);
    };
    gsap.ticker.add(tick);

    // ------------------------------------------------------------------ state
    const state = { opened: false, skipped: false, locked: false, dragging: false };
    const ctl = { v: 0 };
    let openTween: gsap.core.Tween | null = null;

    const apply = (v: number) => {
      shared.uOpen.value = v;
      backdrop.style.opacity = String(smooth(0.08, 0.65, v));
      backdrop.style.transform = `scale(${1.08 - 0.08 * smooth(0, 1, v)})`;
      const t = smooth(0.35, 0.9, v);
      titleReveal.style.opacity = String(t);
      titleReveal.style.transform = `translateY(${(1 - t) * 24}px)`;
      hintEl.style.opacity = String(1 - smooth(0, 0.25, v));
    };
    apply(0);

    // ------------------------------------------------------------------ Lenis (only while section is near screen)
    let lenis: Lenis | null = null;
    let lenisTick: ((t: number) => void) | null = null;
    const startLenis = () => {
      if (!useLenis || reduceMotion || lenis) return;
      lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
      lenis.on("scroll", ScrollTrigger.update);
      lenisTick = (t: number) => lenis?.raf(t * 1000);
      gsap.ticker.add(lenisTick);
      gsap.ticker.lagSmoothing(0);
      if (state.locked) lenis.stop();
    };
    const stopLenis = () => {
      if (!lenis) return;
      if (lenisTick) gsap.ticker.remove(lenisTick);
      lenis.destroy();
      lenis = null;
      gsap.ticker.lagSmoothing(500, 33);
    };

    // ------------------------------------------------------------------ scroll lock until the curtain is opened
    const block = (e: Event) => e.preventDefault();
    const blockKeys = (e: KeyboardEvent) => {
      if ([" ", "ArrowDown", "ArrowUp", "PageDown", "PageUp", "End", "Home"].includes(e.key)) {
        e.preventDefault();
      }
    };
    let pinST: ScrollTrigger | undefined;
    const lock = (startTop?: number) => {
      if (state.locked) return;
      state.locked = true;
      lenis?.stop();
      window.scrollTo({
        top: startTop ?? pinST?.start ?? 0,
        behavior: "instant" as ScrollBehavior,
      });
      window.addEventListener("wheel", block, { passive: false });
      window.addEventListener("touchmove", block, { passive: false });
      window.addEventListener("keydown", blockKeys);
    };
    const unlock = () => {
      if (!state.locked) return;
      state.locked = false;
      window.removeEventListener("wheel", block);
      window.removeEventListener("touchmove", block);
      window.removeEventListener("keydown", blockKeys);
      lenis?.start();
    };

    // ------------------------------------------------------------------ open interaction
    const onOpened = () => {
      if (state.opened) return;
      state.opened = true;
      overlay.style.pointerEvents = "none";
      unlock();
      gsap.to(cueEl, { opacity: 1, duration: 0.8, delay: 0.4 });
    };
    const animateTo = (target: number, duration: number, ease: string) => {
      openTween?.kill();
      openTween = gsap.to(ctl, {
        v: target,
        duration,
        ease,
        onUpdate: () => apply(ctl.v),
        onComplete: () => {
          if (target >= 1) onOpened();
        },
      });
    };

    let startX = 0;
    let startV = 0;
    let moved = 0;
    const onDown = (e: PointerEvent) => {
      if (state.opened) return;
      if ((e.target as HTMLElement).closest("[data-skip]")) return;
      state.dragging = true;
      startX = e.clientX;
      startV = ctl.v;
      moved = 0;
      openTween?.kill();
      overlay.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!state.dragging) return;
      const dx = Math.abs(e.clientX - startX);
      moved = Math.max(moved, dx);
      if (moved > 6) {
        ctl.v = clamp01(startV + dx / (stage.clientWidth * 0.45));
        apply(ctl.v);
      }
    };
    const onUp = () => {
      if (!state.dragging) return;
      state.dragging = false;
      if (moved < 6) animateTo(1, 2, "power3.inOut");
      else if (ctl.v > 0.35) animateTo(1, 0.6 + 1.2 * (1 - ctl.v), "power3.out");
      else animateTo(0, 0.8, "power3.out");
    };
    overlay.addEventListener("pointerdown", onDown);
    overlay.addEventListener("pointermove", onMove);
    overlay.addEventListener("pointerup", onUp);
    overlay.addEventListener("pointercancel", onUp);

    actions.current.open = () => {
      if (state.opened || openTween?.isActive()) return;
      animateTo(1, 2, "power3.inOut");
    };
    actions.current.skip = () => {
      openTween?.kill();
      ctl.v = 1;
      apply(1);
      state.skipped = true;
      onOpened();
      const y = (pinST?.end ?? 0) + 2;
      if (lenis) lenis.scrollTo(y, { duration: 1.6 });
      else window.scrollTo({ top: y, behavior: "smooth" });
    };

    // ------------------------------------------------------------------ scroll timeline (after opening)
    const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });

    // curtains slide away + title leaves
    tl.to(shared.uExit, { value: 1, duration: 0.12, ease: "power1.inOut" }, 0)
      .to(titleScroll, { opacity: 0, y: -60, scale: 1.08, duration: 0.1 }, 0)
      .to(cueEl, { opacity: 0, duration: 0.05 }, 0)
      // banner frame expands to full bleed
      .fromTo(
        frame,
        { width: "90vw", height: "80vh", borderRadius: 48, borderWidth: 4 },
        { width: "100vw", height: "100vh", borderRadius: 0, borderWidth: 0, duration: 0.15 },
        0
      )
      // 3D matrix unfurls
      .fromTo(
        grid,
        { rotationX: 25, rotationY: -45, rotationZ: 15, z: -800 },
        { rotationX: 4, rotationY: -8, rotationZ: 2, z: 0, duration: 0.85 },
        0.15
      );

    const yFrom = [0, -40, 0, -30];
    const yTo = [-40, 10, -40, 20];
    cols.forEach((col, i) => {
      tl.fromTo(col, { yPercent: yFrom[i] }, { yPercent: yTo[i], duration: 0.85 }, 0.15);
    });

    tl.fromTo(endEl, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.1 }, 0.9);

    let progressTween: gsap.core.Tween | null = null;
    pinST = ScrollTrigger.create({
      trigger: stage,
      start: "top top",
      end: "+=500%",
      pin: true,
      pinSpacing: true,
      anticipatePin: 1,
      onEnter: (self) => {
        if (!state.opened && !state.skipped) lock(self.start);
      },
      onEnterBack: (self) => {
        if (!state.opened && !state.skipped) lock(self.start);
      },
      onUpdate: (self) => {
        if (!state.opened) {
          if (!state.skipped && !state.locked && self.isActive) lock(self.start);
          if (state.locked && Math.abs(window.scrollY - self.start) > 1) {
            window.scrollTo({ top: self.start, behavior: "instant" as ScrollBehavior });
          }
          return;
        }
        progressTween?.kill();
        progressTween = gsap.to(tl, {
          progress: self.progress,
          duration: 0.6,
          ease: "power2.out",
          overwrite: true,
        });
      },
    });

    const outerST = ScrollTrigger.create({
      trigger: outer,
      start: "top bottom",
      end: "bottom top",
      onToggle: (self) => {
        visible = self.isActive;
        if (self.isActive) startLenis();
        else stopLenis();
      },
    });
    visible = outerST.isActive;
    if (visible) startLenis();

    // reduced motion: no curtain, no lock — go straight to the gallery
    if (reduceMotion) {
      ctl.v = 1;
      apply(1);
      shared.uExit.value = 1;
      state.opened = true;
      overlay.style.display = "none";
      canvas.style.display = "none";
      cueEl.style.opacity = "1";
    }

    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener("load", onLoad);

    // ------------------------------------------------------------------ cleanup
    return () => {
      document.documentElement.style.scrollBehavior = prevScrollBehavior;
      window.removeEventListener("load", onLoad);
      stage.removeEventListener("pointermove", onPointerMoveLight);
      overlay.removeEventListener("pointerdown", onDown);
      overlay.removeEventListener("pointermove", onMove);
      overlay.removeEventListener("pointerup", onUp);
      overlay.removeEventListener("pointercancel", onUp);
      unlock();
      stopLenis();
      openTween?.kill();
      progressTween?.kill();
      tl.kill();
      pinST?.kill();
      outerST.kill();
      gsap.ticker.remove(tick);
      ro.disconnect();
      sideGeo.dispose();
      valGeo.dispose();
      leftMat.dispose();
      rightMat.dispose();
      valMat.dispose();
      renderer.dispose();
    };
  }, [useLenis]);

  return (
    <section
      ref={outerRef}
      aria-label="Club inauguration"
      className={styles.outer}
    >
      <div ref={stageRef} className={styles.stage}>
        {/* ---------- stage behind the curtain ---------- */}
        <div
          ref={backdropRef}
          className={styles.backdrop}
          style={{ opacity: 0, willChange: "transform, opacity" }}
        >
          <div className={styles.spotlight} />
          <div
            ref={frameRef}
            className={styles.frame}
            style={{
              width: "90vw",
              height: "80vh",
              borderRadius: 48,
              borderStyle: "solid",
              borderWidth: 4,
              borderColor: "#2c2738",
              willChange: "transform",
            }}
          >
            <div className={styles.perspectiveWrap}>
              {/* ambient masks */}
              <div className={styles.maskV} />
              <div className={styles.maskH} />

              <div
                ref={gridRef}
                className={styles.grid}
                style={{ transformStyle: "preserve-3d", willChange: "transform" }}
              >
                {columns.map((col, ci) => (
                  <div key={ci} data-col className={styles.col}>
                    {col.map((src, i) => (
                      <ImageCard key={`${ci}-${i}`} src={src} />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ---------- title (revealed by the curtain, leaves on scroll) ---------- */}
        <div
          ref={titleRevealRef}
          className={styles.titleReveal}
          style={{ opacity: 0 }}
        >
          <div ref={titleScrollRef} className={styles.titleScroll}>
            <div className={styles.titleGlow} />
            <p className={styles.eyebrow}>{eyebrow}</p>
            <h2 className={styles.title}>{title}</h2>
            <p className={styles.subtitle}>{subtitle}</p>
          </div>
        </div>

        {/* ---------- scroll cue + end label ---------- */}
        <div ref={cueRef} className={styles.cue} style={{ opacity: 0 }}>
          <span className={styles.cueText}>{cue}</span>
          <span className={styles.cueLine} />
        </div>
        <div ref={endRef} className={styles.endLabel} style={{ opacity: 0 }}>
          {endLabel} ↓
        </div>

        {/* ---------- three.js curtain ---------- */}
        <canvas ref={canvasRef} aria-hidden="true" className={styles.canvas} />

        {/* ---------- interaction layer (tap / drag to open) ---------- */}
        <div ref={overlayRef} className={styles.overlay}>
          <div ref={hintRef} className={styles.hint}>
            <button
              type="button"
              onClick={() => actions.current.open()}
              aria-label="Open the curtain"
              className={styles.openBtn}
            >
              <span className={styles.openPing} />
              {openLabel}
            </button>
            <span className={styles.hintText}>← {hint} →</span>
          </div>

          <button
            type="button"
            data-skip
            onClick={() => actions.current.skip()}
            className={styles.skipBtn}
          >
            Skip intro
          </button>
        </div>
      </div>
    </section>
  );
}
