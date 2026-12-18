"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Snowfall modelled on leetcode.com's winter effect (measured from a
 * screencast of it):
 *
 * - Round, soft flakes drawn over the page at low opacity, in three depths:
 *   tiny dots (~1-2px, ~90px/s, noticeable sideways drift), small flakes
 *   (~3-4px, ~80px/s) and a few large out-of-focus "bokeh" flakes that drift
 *   slowly (~30px/s) and wander.
 * - Each flake keeps its own path; nothing moves the whole field at once. The
 *   pointer only touches flakes within ~100px: they are pushed aside, and they
 *   are swept along with the cursor's own motion, so even a small nudge of the
 *   mouse visibly stirs the nearby snow. It never reads the cat.
 * - One rAF loop, paused while the tab is hidden; nothing under reduced motion.
 */

type Kind = 0 | 1 | 2; // tiny, small, bokeh

type Flake = {
  kind: Kind;
  x: number;
  y: number;
  r: number; // radius, CSS px
  alpha: number;
  vy: number; // fall speed, px/s
  drift: number; // own sideways speed, px/s
  phase: number;
  swayAmp: number; // px/s of sinusoidal sideways motion
  swayFreq: number; // rad/s
  pushX: number; // transient push from the pointer, px/s
  pushY: number;
};

const AREA_PER_FLAKE = 7500; // px² of viewport per flake (~170 on 1440x900)
const MIN_FLAKES = 30;
const MAX_FLAKES = 220;
const REPEL_RADIUS = 100;
const REPEL_STRENGTH = 1400; // px/s² at the pointer
const SWEEP_GAIN = 0.9; // share of the cursor's velocity handed to a flake at the pointer
const SWEEP_SCATTER = 0.6; // extra outward kick, as a share of cursor speed
const MAX_PUSH = 450; // px/s cap on any flake's push
const MAX_POINTER_STEP = 160; // px; larger per-frame jumps are re-entries, not motion
const SWEEP_RESPONSE = 22; // 1/s, how fast a flake picks up the cursor's motion
const PUSH_DAMPING = 1.8; // 1/s
const MAX_DPR = 2;

const DARK_RGB = "236,244,255";
const LIGHT_RGB = "110,145,190";

const rand = (min: number, max: number) => min + Math.random() * (max - min);

function makeFlake(width: number, height: number, anywhereY: boolean): Flake {
  const roll = Math.random();
  const kind: Kind = roll < 0.55 ? 0 : roll < 0.92 ? 1 : 2;
  const base = {
    kind,
    x: Math.random() * width,
    y: 0,
    phase: Math.random() * Math.PI * 2,
    pushX: 0,
    pushY: 0,
  };
  let flake: Flake;
  if (kind === 0) {
    flake = { ...base, r: rand(0.7, 1.1), alpha: rand(0.4, 0.65), vy: rand(60, 130), drift: rand(-40, 40), swayAmp: rand(5, 15), swayFreq: rand(0.8, 1.6) };
  } else if (kind === 1) {
    flake = { ...base, r: rand(1.3, 2), alpha: rand(0.45, 0.7), vy: rand(62, 95), drift: rand(-18, 18), swayAmp: rand(8, 20), swayFreq: rand(0.5, 1.1) };
  } else {
    flake = { ...base, r: rand(3.5, 6), alpha: rand(0.1, 0.2), vy: rand(20, 40), drift: rand(-10, 10), swayAmp: rand(15, 30), swayFreq: rand(0.25, 0.6) };
  }
  flake.y = anywhereY ? Math.random() * height : -flake.r * 2 - Math.random() * 60;
  return flake;
}

/** Pre-rendered soft disc used for the bokeh flakes (cheaper than per-frame gradients). */
function makeBokehSprite(rgb: string): HTMLCanvasElement {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, `rgba(${rgb},1)`);
    grad.addColorStop(0.45, `rgba(${rgb},0.75)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  return c;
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

    const targetCount = () =>
      Math.max(MIN_FLAKES, Math.min(MAX_FLAKES, Math.round((width * height) / AREA_PER_FLAKE)));

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = targetCount();
      if (flakes.length > count) flakes.length = count;
      while (flakes.length < count) flakes.push(makeFlake(width, height, true));
      for (const f of flakes) {
        if (f.x > width) f.x = Math.random() * width;
        if (f.y > height) f.y = Math.random() * height;
      }
    };
    resize();

    // Theme colour: soft white on the dark theme, deeper ice blue on light.
    let rgb = DARK_RGB;
    let bokeh = makeBokehSprite(rgb);
    const readTheme = () => {
      const next = document.documentElement.classList.contains("dark") ? DARK_RGB : LIGHT_RGB;
      if (next !== rgb) {
        rgb = next;
        bokeh = makeBokehSprite(rgb);
      }
    };
    readTheme();
    const themeObserver = new MutationObserver(readTheme);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    // Pointer: listeners only store the latest position; the loop applies it.
    let pointerX = 0;
    let pointerY = 0;
    let hasPointer = false;
    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
      hasPointer = true;
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      pointerX = t.clientX;
      pointerY = t.clientY;
      hasPointer = true;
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

    // Cursor velocity, measured in the loop from the stored position.
    let prevPointerX = 0;
    let prevPointerY = 0;
    let hadPointer = false;

    let rafId: number | null = null;
    let last = performance.now();
    let elapsed = 0;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);
      const damping = Math.exp(-dt * PUSH_DAMPING);

      let pointerVX = 0;
      let pointerVY = 0;
      if (hasPointer && hadPointer && dt > 0) {
        const mx = pointerX - prevPointerX;
        const my = pointerY - prevPointerY;
        if (Math.abs(mx) < MAX_POINTER_STEP && Math.abs(my) < MAX_POINTER_STEP) {
          pointerVX = mx / dt;
          pointerVY = my / dt;
        }
      }
      const pointerSpeed = Math.hypot(pointerVX, pointerVY);
      prevPointerX = pointerX;
      prevPointerY = pointerY;
      hadPointer = hasPointer;

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];

        // Local pointer influence only: flakes near the cursor are pushed away
        // from it and swept along with its motion. Lighter flakes react more.
        if (hasPointer) {
          const dx = f.x - pointerX;
          const dy = f.y - pointerY;
          const d2 = dx * dx + dy * dy;
          if (d2 < REPEL_RADIUS * REPEL_RADIUS && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            const k = 1 - d / REPEL_RADIUS;
            const lightness = f.kind === 2 ? 0.6 : f.kind === 1 ? 0.85 : 1;
            const a = REPEL_STRENGTH * k * k * dt;
            f.pushX += nx * a;
            f.pushY += ny * a * 0.6;
            if (pointerSpeed > 0) {
              // Blend toward the cursor's velocity instead of adding it every
              // frame, so a held-still flake never outruns the mouse.
              const blend = Math.min(1, k * lightness * SWEEP_RESPONSE * dt);
              f.pushX += (pointerVX * SWEEP_GAIN - f.pushX) * blend;
              f.pushY += (pointerVY * SWEEP_GAIN - f.pushY) * blend;
              const kick = pointerSpeed * SWEEP_SCATTER * k * lightness * 8 * dt;
              f.pushX += nx * kick;
              f.pushY += ny * kick;
            }
            const p = Math.hypot(f.pushX, f.pushY);
            if (p > MAX_PUSH) {
              f.pushX *= MAX_PUSH / p;
              f.pushY *= MAX_PUSH / p;
            }
          }
        }
        f.pushX *= damping;
        f.pushY *= damping;

        const sway = Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp;
        f.x += (f.drift + sway + f.pushX) * dt;
        f.y += (f.vy + f.pushY) * dt;

        // Respawn above the top once off the bottom; wrap at the sides.
        const margin = f.r * 3;
        if (f.y > height + margin) {
          f.y = -margin - Math.random() * 40;
          f.x = Math.random() * width;
          f.pushX = 0;
          f.pushY = 0;
        } else if (f.y < -margin - 80) {
          f.y = height + margin;
        }
        if (f.x < -margin) f.x += width + margin * 2;
        else if (f.x > width + margin) f.x -= width + margin * 2;

        if (f.kind === 2) {
          const s = f.r * 2.4;
          ctx.globalAlpha = f.alpha;
          ctx.drawImage(bokeh, f.x - s / 2, f.y - s / 2, s, s);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = `rgba(${rgb},${f.alpha})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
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
