"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Tiny pixel paw prints left in the snow behind the cat.
 *
 * The cat (components/companion/PixelCatCompanion) is not touched: each frame
 * this reads #oneko-cat's box and its data-sprite (a direction name such as
 * "NE" only while it runs). Prints spawn every ~26px of travel and fade out.
 */

const CAT_ID = "oneko-cat";
const MOVING_SPRITES = new Set(["N", "NE", "E", "SE", "S", "SW", "W", "NW"]);
const SPAWN_DISTANCE = 26; // px of travel between prints
const LIFETIME = 1.6; // s
const MAX_PRINTS = 24;
const START_ALPHA = 0.75;
const COLOR_RGB = "169,191,220"; // #a9bfdc
const SIDE_OFFSET = 3; // px left/right of the path
const TOE_HEEL_GAP = 4; // px along the path

type Print = {
  alive: boolean;
  x: number;
  y: number;
  dx: number; // unit direction of travel
  dy: number;
  side: 1 | -1;
  born: number; // s
};

export default function PawPrints() {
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
    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    };
    resize();

    // Object pool: no allocation per frame.
    const prints: Print[] = Array.from({ length: MAX_PRINTS }, () => ({
      alive: false,
      x: 0,
      y: 0,
      dx: 0,
      dy: 1,
      side: 1 as const,
      born: 0,
    }));
    let next = 0;
    let side: 1 | -1 = 1;

    let cat: HTMLElement | null = null;
    let anchorX = 0;
    let anchorY = 0;
    let hasAnchor = false;
    let drewLastFrame = false;

    let rafId: number | null = null;

    const frame = (nowMs: number) => {
      rafId = requestAnimationFrame(frame);
      const now = nowMs / 1000;

      if (!cat || !cat.isConnected) cat = document.getElementById(CAT_ID);

      if (cat) {
        const rect = cat.getBoundingClientRect();
        // Feet: horizontally centred, near the bottom of the sprite.
        const fx = rect.left + rect.width / 2;
        const fy = rect.top + rect.height * 0.85;
        const moving = MOVING_SPRITES.has(cat.dataset.sprite ?? "");

        if (!moving || !hasAnchor) {
          anchorX = fx;
          anchorY = fy;
          hasAnchor = true;
        } else {
          const mx = fx - anchorX;
          const my = fy - anchorY;
          const dist = Math.hypot(mx, my);
          if (dist > 200) {
            // Teleport or viewport jump: restart the trail.
            anchorX = fx;
            anchorY = fy;
          } else if (dist >= SPAWN_DISTANCE) {
            const p = prints[next];
            next = (next + 1) % MAX_PRINTS;
            p.alive = true;
            p.x = fx;
            p.y = fy;
            p.dx = mx / dist;
            p.dy = my / dist;
            p.side = side;
            p.born = now;
            side = side === 1 ? -1 : 1;
            anchorX = fx;
            anchorY = fy;
          }
        }
      } else {
        hasAnchor = false;
      }

      let any = false;
      for (let i = 0; i < MAX_PRINTS; i++) {
        const p = prints[i];
        if (p.alive && now - p.born >= LIFETIME) p.alive = false;
        if (p.alive) any = true;
      }
      if (!any && !drewLastFrame) return;

      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < MAX_PRINTS; i++) {
        const p = prints[i];
        if (!p.alive) continue;
        const alpha = START_ALPHA * (1 - (now - p.born) / LIFETIME);
        // Perpendicular to travel, for alternating left/right feet.
        const bx = p.x - p.dy * SIDE_OFFSET * p.side;
        const by = p.y + p.dx * SIDE_OFFSET * p.side;
        const half = TOE_HEEL_GAP / 2;
        ctx.fillStyle = `rgba(${COLOR_RGB},${alpha})`;
        // Toe and heel, two 2x2 squares.
        ctx.fillRect(Math.round(bx + p.dx * half) - 1, Math.round(by + p.dy * half) - 1, 2, 2);
        ctx.fillRect(Math.round(bx - p.dx * half) - 1, Math.round(by - p.dy * half) - 1, 2, 2);
      }
      drewLastFrame = any;
    };

    const start = () => {
      if (rafId === null) rafId = requestAnimationFrame(frame);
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
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reducedMotion]);

  if (reducedMotion) return null;

  return <canvas ref={canvasRef} className="festive-paws" aria-hidden="true" />;
}
