"use client";

import { useEffect, useRef } from "react";

export interface CursorAmbientLightProps {
  /** Glow radius in pixels (diameter = radius * 2). Default: 450px (300–500px range). */
  radius?: number;
  /** Natural frequency (rad/s) for critically damped spring interpolation. Lower = more weight/delay. Default: 13.5. */
  omega?: number;
  /** Additional custom class name on the fixed overlay container. */
  className?: string;
}

/**
 * CursorAmbientLight
 *
 * Premium, GPU-composited cursor-following ambient radial glow.
 * - Uses critically damped spring physics inside requestAnimationFrame for
 *   weighty, fluid movement and smooth natural deceleration with zero overshoot.
 * - Renders the gradient once on a fixed-size element and translates exclusively
 *   via `translate3d(...)` so zero paint/gradient rasterization happens per frame.
 * - Auto-pauses RAF once settled within sub-pixel tolerance (0% idle CPU/GPU).
 * - Automatically disables on touch-only devices and `prefers-reduced-motion`.
 * - Strictly non-interactive (`pointer-events: none`) and layered behind content (`-z-10`).
 */
export function CursorAmbientLight({
  radius = 450,
  omega = 13.5,
  className = "",
}: CursorAmbientLightProps) {
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const el = glowRef.current;
    if (!el) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const touchOnlyQuery = window.matchMedia("(hover: none) and (pointer: coarse)");

    let isEnabled = !motionQuery.matches && !touchOnlyQuery.matches;

    // Physics state stored purely in closure refs (zero React re-renders)
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let velocityX = 0;
    let velocityY = 0;

    let hasPointer = false;
    let isVisible = false;
    let rafId: number | null = null;
    let lastTime = 0;

    const diameter = radius * 2;
    el.style.width = `${diameter}px`;
    el.style.height = `${diameter}px`;

    const applyTransform = (x: number, y: number) => {
      // Sub-pixel translate3d keeps diagonal & slow movement silky smooth on GPU
      el.style.transform = `translate3d(${(x - radius).toFixed(2)}px, ${(y - radius).toFixed(2)}px, 0)`;
    };

    const setOpacity = (visible: boolean) => {
      isVisible = visible;
      el.style.opacity = visible ? "1" : "0";
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const stepPhysics = (now: number) => {
      if (!isEnabled || document.hidden) {
        stopLoop();
        return;
      }

      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      // Clamp dt to 50ms to prevent jumps after frame drops or tab switches
      const totalDt = Math.min(Math.max(rawDt, 0.001), 0.05);

      // Substep at <= 8ms for unconditional stability on high/low refresh rates
      const substeps = Math.max(1, Math.ceil(totalDt / 0.008));
      const dt = totalDt / substeps;
      const stiffness = omega * omega;
      const damping = 2 * omega; // zeta = 1.0 (critically damped: zero overshoot)

      for (let i = 0; i < substeps; i++) {
        const ax = stiffness * (targetX - currentX) - damping * velocityX;
        const ay = stiffness * (targetY - currentY) - damping * velocityY;
        velocityX += ax * dt;
        velocityY += ay * dt;
        currentX += velocityX * dt;
        currentY += velocityY * dt;
      }

      const dist = Math.hypot(targetX - currentX, targetY - currentY);
      const speed = Math.hypot(velocityX, velocityY);

      if (dist < 0.15 && speed < 0.5) {
        currentX = targetX;
        currentY = targetY;
        velocityX = 0;
        velocityY = 0;
        applyTransform(currentX, currentY);
        rafId = null;
        return;
      }

      applyTransform(currentX, currentY);
      rafId = requestAnimationFrame(stepPhysics);
    };

    const ensureLoop = () => {
      if (!isEnabled || !hasPointer || rafId !== null) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(stepPhysics);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isEnabled || e.pointerType === "touch") return;

      targetX = e.clientX;
      targetY = e.clientY;

      if (!hasPointer) {
        // Initialize directly at first cursor coordinates so glow fades in cleanly in place
        hasPointer = true;
        currentX = targetX;
        currentY = targetY;
        velocityX = 0;
        velocityY = 0;
        applyTransform(currentX, currentY);
      }

      if (!isVisible) {
        setOpacity(true);
      }

      ensureLoop();
    };

    const handleDocumentLeave = () => {
      if (!hasPointer) return;
      setOpacity(false);
    };

    const handleDocumentEnter = (e: MouseEvent) => {
      if (!isEnabled || !hasPointer) return;
      targetX = e.clientX;
      targetY = e.clientY;
      setOpacity(true);
      ensureLoop();
    };

    const handleWindowBlur = () => {
      if (isVisible) {
        setOpacity(false);
      }
      stopLoop();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else if (isVisible && hasPointer && isEnabled) {
        ensureLoop();
      }
    };

    const syncEnvironmentSupport = () => {
      const nextEnabled = !motionQuery.matches && !touchOnlyQuery.matches;
      if (nextEnabled === isEnabled) return;
      isEnabled = nextEnabled;
      if (!isEnabled) {
        stopLoop();
        hasPointer = false;
        setOpacity(false);
      }
    };

    // Start hidden until pointer enters and moves
    setOpacity(false);

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", handleDocumentLeave, {
      passive: true,
    });
    document.documentElement.addEventListener("mouseenter", handleDocumentEnter, {
      passive: true,
    });
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    motionQuery.addEventListener("change", syncEnvironmentSupport);
    touchOnlyQuery.addEventListener("change", syncEnvironmentSupport);

    return () => {
      stopLoop();
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener("mouseleave", handleDocumentLeave);
      document.documentElement.removeEventListener("mouseenter", handleDocumentEnter);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      motionQuery.removeEventListener("change", syncEnvironmentSupport);
      touchOnlyQuery.removeEventListener("change", syncEnvironmentSupport);
    };
  }, [radius, omega]);

  return (
    <div
      aria-hidden="true"
      data-testid="cursor-ambient-light"
      className={`fixed inset-0 -z-10 pointer-events-none overflow-hidden select-none ${className}`}
    >
      <div
        ref={glowRef}
        className="cursor-ambient-glow"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          opacity: 0,
          borderRadius: "9999px",
          pointerEvents: "none",
          filter: "blur(18px)",
          willChange: "transform, opacity",
          transition: "opacity 450ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      />
    </div>
  );
}

