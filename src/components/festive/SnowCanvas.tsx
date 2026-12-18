"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Cursor-reactive pixel snow.
 *
 * - 1x backing store and integer coordinates: flakes are crisp square pixels.
 * - Sits at z-index -1 (above the page background, below all content).
 * - Reacts to the pointer only: horizontal pointer speed becomes wind and
 *   flakes near the pointer are nudged away. It never reads the cat.
 * - One rAF loop, paused while the tab is hidden; nothing under reduced motion.
 */

type Flake = {
  x: number;
  y: number;
  size: 1 | 2 | 3;
  speed: number; // px/s
  alpha: number;
  phase: number;
  swayAmp: number;
  swayFreq: number;
  vx: number; // transient push from the pointer (px/s)
  vy: number;
};

const DESKTOP_COUNT = 90;
const MOBILE_COUNT = 35;
const MOBILE_BREAKPOINT = 768;
const REPEL_RADIUS = 70;
const REPEL_STRENGTH = 260; // px/s at the pointer
const WIND_TAU = 0.2; // s; wind is mostly gone after ~600 ms
const WIND_GAIN = 0.35;
const WIND_MAX = 160; // px/s

const DARK_RGB = "214,232,255";
const LIGHT_RGB = "104,142,196";

function makeFlake(width: number, height: number, anywhereY: boolean): Flake {
  const r = Math.random();
  const size: 1 | 2 | 3 = r < 0.5 ? 1 : r < 0.85 ? 2 : 3;
  const base = size === 1 ? 20 : size === 2 ? 32 : 46;
  return {
    x: Math.random() * width,
    y: anywhereY ? Math.random() * height : -size - Math.random() * 40,
    size,
    speed: base + Math.random() * 14,
    alpha: size === 1 ? 0.55 + Math.random() * 0.1 : size === 2 ? 0.7 + Math.random() * 0.1 : 0.85 + Math.random() * 0.05,
    phase: Math.random() * Math.PI * 2,
    swayAmp: 6 + Math.random() * 10,
    swayFreq: 0.4 + Math.random() * 0.6,
    vx: 0,
    vy: 0,
  };
}

export default function SnowCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [reducedMotion, setReducedMotion] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    const flakes: Flake[] = [];

    const targetCount = () => (window.innerWidth < MOBILE_BREAKPOINT ? MOBILE_COUNT : DESKTOP_COUNT);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      // 1x backing store: no devicePixelRatio scaling, CSS keeps it pixelated.
      canvas.width = width;
      canvas.height = height;
      const count = targetCount();
      if (flakes.length > count) flakes.length = count;
      while (flakes.length < count) flakes.push(makeFlake(width, height, true));
      for (const f of flakes) {
        if (f.x > width) f.x = Math.random() * width;
        if (f.y > height) f.y = Math.random() * height;
      }
    };
    resize();

    // Theme colour (dark site default; light theme gets a deeper ice blue).
    let rgb = DARK_RGB;
    const readTheme = () => {
      rgb = document.documentElement.classList.contains("dark") ? DARK_RGB : LIGHT_RGB;
    };
    readTheme();
    const themeObserver = new MutationObserver(readTheme);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    // Pointer state: listeners only store the latest position, the loop applies it.
    let pointerX = 0;
    let pointerY = 0;
    let hasPointer = false;
    let pointerDirty = false;
    let lastPointerX = 0;
    let wind = 0;

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
      if (!hasPointer) lastPointerX = pointerX;
      hasPointer = true;
      pointerDirty = true;
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      pointerX = t.clientX;
      pointerY = t.clientY;
      if (!hasPointer) lastPointerX = pointerX;
      hasPointer = true;
      pointerDirty = true;
    };
    const onPointerGone = () => {
      hasPointer = false;
    };
    const onMouseOut = (e: MouseEvent) => {
      if (!e.relatedTarget) hasPointer = false;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onPointerGone, { passive: true });
    window.addEventListener("blur", onPointerGone);
    document.addEventListener("mouseout", onMouseOut, { passive: true });

    let rafId: number | null = null;
    let last = performance.now();
    let elapsed = 0;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      elapsed += dt;

      // Wind from the pointer's horizontal velocity, decaying exponentially.
      const decay = Math.exp(-dt / WIND_TAU);
      if (pointerDirty && dt > 0) {
        const instVx = (pointerX - lastPointerX) / dt;
        wind = wind * decay + instVx * WIND_GAIN * (1 - decay);
        pointerDirty = false;
      } else {
        wind *= decay;
      }
      lastPointerX = pointerX;
      if (wind > WIND_MAX) wind = WIND_MAX;
      else if (wind < -WIND_MAX) wind = -WIND_MAX;
      // No pointer at all (e.g. touch device at rest): slow ambient drift.
      const ambient = hasPointer ? 0 : Math.sin(elapsed * 0.25) * 8;

      ctx.clearRect(0, 0, width, height);

      const pushDecay = Math.exp(-dt * 3);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];

        if (hasPointer) {
          const dx = f.x - pointerX;
          const dy = f.y - pointerY;
          const d2 = dx * dx + dy * dy;
          if (d2 < REPEL_RADIUS * REPEL_RADIUS && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const k = 1 - d / REPEL_RADIUS;
            const push = REPEL_STRENGTH * k * k * dt * 6;
            f.vx += (dx / d) * push;
            f.vy += (dy / d) * push * 0.5;
          }
        }
        f.vx *= pushDecay;
        f.vy *= pushDecay;

        const windFactor = 0.6 + f.size * 0.2;
        f.x += ((wind + ambient) * windFactor + f.vx) * dt;
        f.y += (f.speed + f.vy) * dt;

        // Wrap at the edges and the bottom.
        if (f.y > height + 4) {
          f.y = -f.size - Math.random() * 20;
          f.x = Math.random() * width;
        } else if (f.y < -40) {
          f.y = height;
        }
        if (f.x < -20) f.x += width + 40;
        else if (f.x > width + 20) f.x -= width + 40;

        const sway = Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp;
        ctx.fillStyle = `rgba(${rgb},${f.alpha})`;
        ctx.fillRect(Math.round(f.x + sway), Math.round(f.y), f.size, f.size);
      }
    };

    const start = () => {
      if (rafId !== null) return;
      last = performance.now();
      rafId = requestAnimationFrame(frame);
    };
    const stop = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);
    if (!document.hidden) start();

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 150);
    };
    window.addEventListener("resize", onResize);

    return () => {
      stop();
      clearTimeout(resizeTimer);
      themeObserver.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onPointerGone);
      window.removeEventListener("blur", onPointerGone);
      document.removeEventListener("mouseout", onMouseOut);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reducedMotion]);

  if (reducedMotion) return null;

  return <canvas ref={canvasRef} className="festive-snow" aria-hidden="true" />;
}
