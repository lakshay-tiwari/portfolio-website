"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Bug Hunt — squash bugs before they reach production.                       */
/*                                                                            */
/*  Red bugs: tap to squash (+points × combo). A bug reaching production costs */
/*  a life. Green features: leave them alone — they ship for a bonus. Amber    */
/*  hotfix: clears every bug on screen.                                        */
/*                                                                            */
/*  Difficulty climbs in levels (one every LEVEL_SECONDS): bugs get faster,    */
/*  spawn more often, and new kinds unlock — zigzag (L3), armored (L4),        */
/*  sprinter (L5), splitter (L6).                                              */
/* -------------------------------------------------------------------------- */

type Kind = "bug" | "feature" | "hotfix";
type Variant = "normal" | "zigzag" | "armored" | "sprinter" | "splitter";
type Phase = "idle" | "playing" | "paused" | "over";

type Entity = {
  kind: Kind;
  variant: Variant;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  phase: number;
  wobble: number;
};

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string };
type FloatText = { x: number; y: number; text: string; life: number; color: string };
type Banner = { title: string; subtitle: string; life: number };

type Hud = { score: number; best: number; lives: number; combo: number; level: number };

const MAX_LIVES = 3;
const LEVEL_SECONDS = 20;
const COMBO_WINDOW = 1.1; // seconds between squashes to keep a combo
const MAX_COMBO = 5;
const GUTTER = 34; // fake editor line-number gutter
const PROD_BAND = 30; // "production" zone at the bottom
const BANNER_SECONDS = 2.2;
const BEST_KEY = "bug-hunt-best";

const COLORS = {
  bug: "#ef4444", // error-500
  bugDark: "#b91c1c",
  armor: "#7f1d1d",
  feature: "#10b981", // primary-500
  hotfix: "#f59e0b", // warning-500
};

/** What each level introduces — shown in the level-up banner. */
const UNLOCKS: Record<number, string> = {
  2: "Features ship more often. Don't squash them",
  3: "Zigzag bugs weave side to side",
  4: "Armored bugs take two hits",
  5: "Sprinters pause, then dash",
  6: "Splitters break in two when squashed",
};

const rand = (min: number, max: number) => min + Math.random() * (max - min);

function levelFor(time: number) {
  return 1 + Math.floor(time / LEVEL_SECONDS);
}

/** Pick a bug variant; harder kinds unlock and get more common as levels rise. */
function pickVariant(level: number): Variant {
  const pool: [Variant, number][] = [["normal", 6]];
  if (level >= 3) pool.push(["zigzag", 1 + (level - 3) * 0.6]);
  if (level >= 4) pool.push(["armored", 1 + (level - 4) * 0.5]);
  if (level >= 5) pool.push(["sprinter", 1 + (level - 5) * 0.5]);
  if (level >= 6) pool.push(["splitter", 1 + (level - 6) * 0.4]);
  const total = pool.reduce((s, [, w]) => s + w, 0);
  let roll = Math.random() * total;
  for (const [v, w] of pool) {
    roll -= w;
    if (roll <= 0) return v;
  }
  return "normal";
}

function createGame() {
  return {
    entities: [] as Entity[],
    particles: [] as Particle[],
    texts: [] as FloatText[],
    banner: null as Banner | null,
    time: 0,
    level: 1,
    spawnIn: 0.6,
    score: 0,
    lives: MAX_LIVES,
    combo: 1,
    lastSquash: -10,
    shake: 0,
    flash: 0,
    flashColor: COLORS.bug,
    codeLines: Array.from({ length: 60 }, () => ({ indent: Math.floor(rand(0, 4)), w: rand(0.15, 0.6) })),
  };
}

type Game = ReturnType<typeof createGame>;

/* ------------------------------- drawing --------------------------------- */

function isDashing(e: Entity, t: number) {
  return Math.sin(t * 2.6 + e.phase) > 0.25;
}

function drawBug(ctx: CanvasRenderingContext2D, e: Entity, t: number) {
  const { x, y, r } = e;
  const legSpeed = e.variant === "sprinter" && isDashing(e, t) ? 26 : 14;
  const step = Math.sin(t * legSpeed + e.phase) * 0.35;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(e.variant === "zigzag" ? Math.atan2(e.vx, Math.max(40, e.vy)) * -0.6 : Math.sin(t * 3 + e.phase) * e.wobble * 0.004);

  // Sprinter speed lines while dashing
  if (e.variant === "sprinter" && isDashing(e, t)) {
    ctx.strokeStyle = "rgba(239,68,68,0.35)";
    ctx.lineWidth = 1.5;
    for (const dx of [-0.45, 0, 0.45]) {
      ctx.beginPath();
      ctx.moveTo(dx * r, -r * 1.2);
      ctx.lineTo(dx * r, -r * 2.1);
      ctx.stroke();
    }
  }

  // legs
  ctx.strokeStyle = COLORS.bugDark;
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  for (let i = -1; i <= 1; i++) {
    const swing = (i % 2 === 0 ? step : -step) * r * 0.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.45, i * r * 0.45);
      ctx.lineTo(side * r * 1.05, i * r * 0.55 + swing * side);
      ctx.stroke();
    }
  }

  // antennae
  ctx.beginPath();
  ctx.moveTo(-r * 0.2, r * 0.85);
  ctx.quadraticCurveTo(-r * 0.5, r * 1.3, -r * 0.6 + step * 3, r * 1.45);
  ctx.moveTo(r * 0.2, r * 0.85);
  ctx.quadraticCurveTo(r * 0.5, r * 1.3, r * 0.6 - step * 3, r * 1.45);
  ctx.stroke();

  // body + head (head faces down, toward production)
  ctx.fillStyle = COLORS.bug;
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.1, r * 0.62, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.bugDark;
  ctx.beginPath();
  ctx.arc(0, r * 0.72, r * 0.34, 0, Math.PI * 2);
  ctx.fill();

  // Armored: heavy shell rim; cracked once hit
  if (e.variant === "armored") {
    ctx.strokeStyle = COLORS.armor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.1, r * 0.62, r * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (e.hp === 1) {
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.35, -r * 0.6);
      ctx.lineTo(-r * 0.05, -r * 0.2);
      ctx.lineTo(-r * 0.25, r * 0.05);
      ctx.lineTo(r * 0.1, r * 0.35);
      ctx.stroke();
    }
  }

  // shell split + spots
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.9);
  ctx.lineTo(0, r * 0.55);
  ctx.stroke();
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  for (const [sx, sy] of [[-0.3, -0.35], [0.3, -0.35], [-0.28, 0.15], [0.28, 0.15]]) {
    ctx.beginPath();
    ctx.arc(sx * r, sy * r, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Splitter: unstable dashed halo
  if (e.variant === "splitter") {
    ctx.strokeStyle = "rgba(239,68,68,0.7)";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.lineDashOffset = -t * 20;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rad: number) {
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawFeature(ctx: CanvasRenderingContext2D, e: Entity, t: number) {
  const { x, y, r } = e;
  const bob = Math.sin(t * 4 + e.phase) * 1.5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = COLORS.feature;
  roundedRect(ctx, -r, -r * 0.8, r * 2, r * 1.6, r * 0.4);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-r * 0.42, 0);
  ctx.lineTo(-r * 0.1, r * 0.32);
  ctx.lineTo(r * 0.45, -r * 0.3);
  ctx.stroke();
  ctx.restore();
}

function drawHotfix(ctx: CanvasRenderingContext2D, e: Entity, t: number) {
  const { x, y, r } = e;
  const pulse = 1 + Math.sin(t * 8) * 0.08;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = "rgba(245, 158, 11, 0.22)";
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.hotfix;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // lightning bolt
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(r * 0.12, -r * 0.62);
  ctx.lineTo(-r * 0.38, r * 0.08);
  ctx.lineTo(-r * 0.02, r * 0.08);
  ctx.lineTo(-r * 0.14, r * 0.62);
  ctx.lineTo(r * 0.38, -r * 0.1);
  ctx.lineTo(r * 0.02, -r * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* -------------------------------- component ------------------------------ */

export function BugHunt() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game>(createGame());
  const phaseRef = useRef<Phase>("idle");
  const sizeRef = useRef({ w: 800, h: 480 });
  const hudRef = useRef<Hud>({ score: 0, best: 0, lives: MAX_LIVES, combo: 1, level: 1 });
  /** Schedules a frame. The loop only keeps running while playing; otherwise it draws once and sleeps. */
  const kickRef = useRef<() => void>(() => {});

  const [phase, setPhaseState] = useState<Phase>("idle");
  const [hud, setHud] = useState<Hud>(hudRef.current);
  const [newBest, setNewBest] = useState(false);

  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  const syncHud = useCallback(() => {
    const g = gameRef.current;
    const prev = hudRef.current;
    if (prev.score !== g.score || prev.lives !== g.lives || prev.combo !== g.combo || prev.level !== g.level) {
      hudRef.current = { ...prev, score: g.score, lives: g.lives, combo: g.combo, level: g.level };
      setHud(hudRef.current);
    }
  }, []);

  // Load best score
  useEffect(() => {
    const stored = Number(window.localStorage.getItem(BEST_KEY) ?? 0);
    if (Number.isFinite(stored) && stored > 0) {
      hudRef.current = { ...hudRef.current, best: stored };
      setHud(hudRef.current);
    }
  }, []);

  const start = useCallback(() => {
    gameRef.current = createGame();
    hudRef.current = { ...hudRef.current, score: 0, lives: MAX_LIVES, combo: 1, level: 1 };
    setHud(hudRef.current);
    setNewBest(false);
    setPhase("playing");
  }, [setPhase]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === "playing") setPhase("paused");
    else if (phaseRef.current === "paused") setPhase("playing");
  }, [setPhase]);

  const endGame = useCallback(() => {
    const g = gameRef.current;
    g.flash = 0;
    g.shake = 0;
    g.banner = null;
    const best = Math.max(hudRef.current.best, g.score);
    if (g.score > hudRef.current.best) {
      window.localStorage.setItem(BEST_KEY, String(g.score));
      setNewBest(true);
    }
    hudRef.current = { ...hudRef.current, best, score: g.score, lives: 0, combo: 1, level: g.level };
    setHud(hudRef.current);
    setPhase("over");
  }, [setPhase]);

  // Resize canvas to its container (crisp on high-DPI screens)
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const resize = () => {
      // The board's size is set in CSS (so it never shifts the page); the canvas just matches it.
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      sizeRef.current = { w, h };
      canvas.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
      kickRef.current();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  // Auto-pause when the tab or window loses focus
  useEffect(() => {
    const pause = () => {
      if (phaseRef.current === "playing") setPhase("paused");
    };
    const onVisibility = () => document.hidden && pause();
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [setPhase]);

  // Auto-pause when the board scrolls out of view
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting && phaseRef.current === "playing") setPhase("paused");
      },
      { threshold: 0.2 },
    );
    io.observe(wrap);
    return () => io.disconnect();
  }, [setPhase]);

  // Redraw when the phase changes (start, pause, resume, game over)
  useEffect(() => {
    kickRef.current();
  }, [phase]);

  // Keyboard: Space/Enter to start, P/Escape to pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA"].includes(target.tagName)) return;
      const p = phaseRef.current;
      if ((e.key === " " || e.key === "Enter") && (p === "idle" || p === "over")) {
        if (!wrapRef.current?.contains(document.activeElement) && document.activeElement !== document.body) return;
        e.preventDefault();
        start();
      } else if ((e.key === "p" || e.key === "P" || e.key === "Escape") && (p === "playing" || p === "paused")) {
        e.preventDefault();
        togglePause();
      } else if (e.key === " " && p === "paused") {
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [start, togglePause]);

  // Main loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let raf = 0;
    let last = performance.now();

    // Canvas can't resolve CSS variables, so read the real next/font family names once.
    const rootStyle = getComputedStyle(document.documentElement);
    const fontVar = (name: string, fallback: string) => {
      const v = rootStyle.getPropertyValue(name).trim();
      return v ? `${v}, ${fallback}` : fallback;
    };
    const FONT = {
      mono: fontVar("--font-mono", "ui-monospace, monospace"),
      sans: fontVar("--font-sans", "system-ui, sans-serif"),
      display: fontVar("--font-display", "system-ui, sans-serif"),
    };

    const burst = (x: number, y: number, color: string, n: number) => {
      const g = gameRef.current;
      const room = Math.max(0, 240 - g.particles.length);
      for (let i = 0; i < Math.min(n, room); i++) {
        const a = rand(0, Math.PI * 2);
        const s = rand(40, 180);
        g.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: rand(0.35, 0.7), color });
      }
    };

    const loseLife = (x: number, y: number, text: string) => {
      const g = gameRef.current;
      const { w } = sizeRef.current;
      g.lives -= 1;
      g.combo = 1;
      g.shake = 0.3;
      g.flash = 0.35;
      g.flashColor = COLORS.bug;
      g.texts.push({ x: Math.min(Math.max(x, 80), w - 80), y, text, life: 0, color: COLORS.bug });
    };

    /** Base fall speed for the current level (px/s). */
    const speedFor = (g: Game) => Math.min(330, 70 + (g.level - 1) * 22 + (g.time % LEVEL_SECONDS) * 0.6);

    const spawn = (g: Game, w: number) => {
      const hasHotfix = g.entities.some((e) => e.kind === "hotfix");
      const featureChance = Math.min(0.32, 0.12 + (g.level - 1) * 0.035);
      const roll = Math.random();
      let kind: Kind = "bug";
      if (g.level >= 2 && !hasHotfix && roll < 0.03) kind = "hotfix";
      else if (g.time > 6 && roll < featureChance) kind = "feature";

      const variant: Variant = kind === "bug" ? pickVariant(g.level) : "normal";
      const r = kind !== "bug" ? (kind === "feature" ? 14 : 15) : variant === "armored" ? 17 : variant === "sprinter" ? 13 : rand(13, 16);
      const base = speedFor(g);
      const speedMul = variant === "armored" ? 0.8 : variant === "zigzag" ? 0.9 : kind === "hotfix" ? 0.8 : 1;
      g.entities.push({
        kind,
        variant,
        r,
        hp: variant === "armored" ? 2 : 1,
        x: rand(GUTTER + r + 8, w - r - 8),
        y: -r * 2,
        vx: variant === "zigzag" ? (Math.random() < 0.5 ? -1 : 1) * rand(90, 130 + g.level * 6) : 0,
        vy: base * rand(0.85, 1.2) * speedMul,
        phase: rand(0, Math.PI * 2),
        wobble: rand(6, 18),
      });
    };

    const update = (dt: number) => {
      const g = gameRef.current;
      const { w, h } = sizeRef.current;
      g.time += dt;

      // Level up
      const level = levelFor(g.time);
      if (level > g.level) {
        g.level = level;
        let subtitle = UNLOCKS[level] ?? "Faster bugs, more of them";
        if (level % 3 === 0 && g.lives < MAX_LIVES) {
          g.lives += 1;
          subtitle += " · +1 life";
        }
        g.banner = { title: `Level ${level}`, subtitle, life: 0 };
      }

      // Spawning — interval shrinks every level
      g.spawnIn -= dt;
      if (g.spawnIn <= 0) {
        g.spawnIn = Math.max(0.2, 1.0 * Math.pow(0.86, g.level - 1)) * rand(0.75, 1.25);
        spawn(g, w);
      }

      // Movement + reaching production
      const prodY = h - PROD_BAND;
      for (const e of g.entities) {
        let vy = e.vy;
        if (e.variant === "sprinter") vy *= isDashing(e, g.time) ? 2.3 : 0.3;
        e.y += vy * dt;

        if (e.variant === "zigzag" || e.vx !== 0) {
          e.x += e.vx * dt;
          if (e.x < GUTTER + e.r || e.x > w - e.r) {
            e.vx *= -1;
            e.x = Math.max(GUTTER + e.r, Math.min(w - e.r, e.x));
          }
          if (e.variant !== "zigzag") e.vx *= 0.96; // splitter fragments drift then settle
        } else {
          e.x += Math.sin(g.time * 2.2 + e.phase) * e.wobble * dt;
          e.x = Math.max(GUTTER + e.r, Math.min(w - e.r, e.x));
        }

        if (e.y - e.r * 0.4 > prodY) {
          e.y = Number.POSITIVE_INFINITY; // mark for removal
          if (e.kind === "bug") {
            loseLife(e.x, prodY - 8, "bug shipped!");
          } else if (e.kind === "feature") {
            g.score += 5;
            g.texts.push({ x: Math.min(Math.max(e.x, 50), w - 50), y: prodY - 8, text: "+5 shipped", life: 0, color: COLORS.feature });
          }
        }
      }
      g.entities = g.entities.filter((e) => Number.isFinite(e.y));

      if (g.time - g.lastSquash > COMBO_WINDOW && g.combo > 1) g.combo = 1;

      for (const p of g.particles) {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.9;
        p.vy = p.vy * 0.9 + 260 * dt;
      }
      g.particles = g.particles.filter((p) => p.life < p.max);
      for (const t of g.texts) {
        t.life += dt;
        t.y -= 34 * dt;
      }
      g.texts = g.texts.filter((t) => t.life < 0.9);
      if (g.banner) {
        g.banner.life += dt;
        if (g.banner.life > BANNER_SECONDS) g.banner = null;
      }
      g.shake = Math.max(0, g.shake - dt);
      g.flash = Math.max(0, g.flash - dt);

      if (g.lives <= 0) endGame();
    };

    const draw = () => {
      const g = gameRef.current;
      const { w, h } = sizeRef.current;
      const dark = document.documentElement.classList.contains("dark");
      const t = g.time;

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      if (g.shake > 0) ctx.translate(rand(-4, 4) * g.shake * 3, rand(-4, 4) * g.shake * 3);

      // Editor background: gutter, line numbers, faux code (scrolls faster each level)
      const lineH = 22;
      const scrollSpeed = 14 + (g.level - 1) * 4;
      const travelled = t * scrollSpeed;
      const scroll = travelled % lineH;
      ctx.fillStyle = dark ? "rgba(255,255,255,0.025)" : "rgba(15,23,42,0.03)";
      ctx.fillRect(0, 0, GUTTER, h);
      ctx.font = `10px ${FONT.mono}`;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const firstLine = Math.floor(travelled / lineH);
      for (let i = -1; i * lineH < h; i++) {
        const y = i * lineH + scroll + lineH / 2;
        const n = Math.max(1, i - firstLine + 200);
        ctx.fillStyle = dark ? "rgba(255,255,255,0.18)" : "rgba(15,23,42,0.25)";
        ctx.fillText(String(n % 1000), GUTTER - 8, y);
        const code = g.codeLines[((n % g.codeLines.length) + g.codeLines.length) % g.codeLines.length];
        ctx.fillStyle = dark ? "rgba(255,255,255,0.04)" : "rgba(15,23,42,0.05)";
        roundedRect(ctx, GUTTER + 14 + code.indent * 16, y - 3.5, (w - GUTTER - 40) * code.w, 7, 3.5);
        ctx.fill();
      }

      // Production band
      const prodY = h - PROD_BAND;
      ctx.fillStyle = dark ? "rgba(239,68,68,0.07)" : "rgba(239,68,68,0.06)";
      ctx.fillRect(0, prodY, w, PROD_BAND);
      ctx.strokeStyle = "rgba(239,68,68,0.5)";
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, prodY + 0.5);
      ctx.lineTo(w, prodY + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(239,68,68,0.8)";
      ctx.fillText("production", GUTTER + 12, prodY + PROD_BAND / 2);

      // Entities
      for (const e of g.entities) {
        if (e.kind === "bug") drawBug(ctx, e, t);
        else if (e.kind === "feature") drawFeature(ctx, e, t);
        else drawHotfix(ctx, e, t);
      }

      // Particles
      for (const p of g.particles) {
        ctx.globalAlpha = 1 - p.life / p.max;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating text
      ctx.textAlign = "center";
      ctx.font = `600 13px ${FONT.mono}`;
      for (const ft of g.texts) {
        ctx.globalAlpha = 1 - ft.life / 0.9;
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // Level-up banner
      if (g.banner) {
        const b = g.banner;
        const fadeIn = Math.min(1, b.life / 0.25);
        const fadeOut = Math.min(1, (BANNER_SECONDS - b.life) / 0.4);
        const a = Math.max(0, Math.min(fadeIn, fadeOut));
        const cy = h * 0.36 - (1 - fadeIn) * 10;
        ctx.globalAlpha = a;
        ctx.textAlign = "center";
        ctx.fillStyle = dark ? "#ffffff" : "#111827";
        ctx.font = `600 30px ${FONT.display}`;
        ctx.fillText(b.title, w / 2, cy);
        ctx.fillStyle = dark ? "rgba(255,255,255,0.7)" : "rgba(17,24,39,0.7)";
        ctx.font = `14px ${FONT.sans}`;
        ctx.fillText(b.subtitle, w / 2, cy + 30);
        ctx.globalAlpha = 1;
      }

      // Hit flash
      if (g.flash > 0) {
        ctx.fillStyle = g.flashColor;
        ctx.globalAlpha = g.flash * 0.25;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
      last = now;
      const playing = phaseRef.current === "playing";
      if (playing) {
        update(dt);
        syncHud();
      }
      draw();
      // Only keep animating during play: idle, paused and game-over screens cost nothing.
      if (playing && phaseRef.current === "playing") raf = requestAnimationFrame(frame);
    };

    const kick = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    kickRef.current = kick;

    // Repaint the static board when the site theme toggles
    const themeObserver = new MutationObserver(kick);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    const dark = () => document.documentElement.classList.contains("dark");

    const onPointer = (ev: PointerEvent) => {
      if (phaseRef.current !== "playing") return;
      const rect = canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      const g = gameRef.current;
      const slop = ev.pointerType === "touch" ? 14 : 6;

      // Topmost (most recently spawned) entity under the pointer
      let hit = -1;
      for (let i = g.entities.length - 1; i >= 0; i--) {
        const e = g.entities[i];
        if (Math.hypot(e.x - x, e.y - y) <= e.r + slop) {
          hit = i;
          break;
        }
      }

      if (hit === -1) {
        if (g.combo > 1) g.texts.push({ x, y, text: "miss", life: 0, color: dark() ? "#9ca3af" : "#6b7280" });
        g.combo = 1;
        return;
      }

      const e = g.entities[hit];

      if (e.kind === "bug" && e.hp > 1) {
        // Armored: crack the shell, knock it back a little
        e.hp -= 1;
        e.y -= 10;
        burst(e.x, e.y, COLORS.armor, 6);
        g.texts.push({ x: e.x, y: e.y - 14, text: "crack", life: 0, color: dark() ? "#fca5a5" : COLORS.bugDark });
        return;
      }

      g.entities.splice(hit, 1);

      if (e.kind === "bug") {
        g.combo = g.time - g.lastSquash <= COMBO_WINDOW ? Math.min(MAX_COMBO, g.combo + 1) : 1;
        g.lastSquash = g.time;
        const base = e.variant === "armored" ? 20 : e.variant === "sprinter" || e.variant === "splitter" ? 15 : 10;
        const pts = (base + (g.level - 1) * 2) * g.combo;
        g.score += pts;
        burst(e.x, e.y, COLORS.bug, 14);
        g.texts.push({ x: e.x, y: e.y - 10, text: g.combo > 1 ? `+${pts} ×${g.combo}` : `+${pts}`, life: 0, color: COLORS.feature });

        if (e.variant === "splitter") {
          for (const dir of [-1, 1]) {
            g.entities.push({
              kind: "bug",
              variant: "normal",
              r: 10,
              hp: 1,
              x: e.x + dir * 8,
              y: e.y,
              vx: dir * rand(110, 160),
              vy: e.vy * 1.15,
              phase: rand(0, Math.PI * 2),
              wobble: 0,
            });
          }
        }
      } else if (e.kind === "feature") {
        burst(e.x, e.y, COLORS.feature, 10);
        loseLife(e.x, e.y - 10, "that was a feature!");
      } else {
        const bugs = g.entities.filter((b) => b.kind === "bug");
        for (const b of bugs) burst(b.x, b.y, COLORS.bug, 8);
        g.score += bugs.length * 5;
        g.entities = g.entities.filter((b) => b.kind !== "bug");
        g.flash = 0.3;
        g.flashColor = COLORS.hotfix;
        burst(e.x, e.y, COLORS.hotfix, 18);
        g.texts.push({ x: e.x, y: e.y - 10, text: `hotfix! +${bugs.length * 5}`, life: 0, color: COLORS.hotfix });
      }
      syncHud();
      if (g.lives <= 0) endGame();
    };

    canvas.addEventListener("pointerdown", onPointer);
    kick();
    return () => {
      cancelAnimationFrame(raf);
      themeObserver.disconnect();
      kickRef.current = () => {};
      canvas.removeEventListener("pointerdown", onPointer);
    };
  }, [endGame, syncHud]);

  const active = phase === "playing" || phase === "paused";

  return (
    <div className="surface !rounded-2xl p-3 sm:p-4">
      {/* HUD */}
      <div className="flex items-center justify-between gap-4 px-1 pb-3">
        <div className="flex items-baseline gap-4 sm:gap-5 font-mono text-sm tabular-nums">
          <span className="text-gray-900 dark:text-white">
            <span className="text-gray-500 dark:text-gray-400">score </span>
            {hud.score}
          </span>
          <span className="text-gray-500 dark:text-gray-400">
            lvl <span className="text-gray-900 dark:text-white">{hud.level}</span>
          </span>
          <span className="hidden sm:inline text-gray-500 dark:text-gray-400">best {hud.best}</span>
          {hud.combo > 1 && phase === "playing" && (
            <span className="text-primary-600 dark:text-primary-400 font-semibold">×{hud.combo}</span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <div role="img" className="flex items-center gap-1.5" aria-label={`${hud.lives} of ${MAX_LIVES} lives left`}>
            {Array.from({ length: MAX_LIVES }, (_, i) => (
              <span
                key={i}
                className={`w-2.5 h-2.5 rounded-full transition-colors ${
                  i < hud.lives ? "bg-primary-500" : "bg-gray-300 dark:bg-white/15"
                }`}
              />
            ))}
          </div>
          {/* Always rendered (hidden when idle/over) so the board never shifts */}
          <button
            type="button"
            onClick={togglePause}
            aria-label={phase === "paused" ? "Resume" : "Pause"}
            aria-hidden={!active}
            tabIndex={active ? 0 : -1}
            className={`${active ? "" : "invisible"} p-1.5 rounded-md text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5 transition-colors`}
          >
            {phase === "paused" ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Board */}
      <div ref={wrapRef} className="relative w-full aspect-[50/31] min-h-[380px] max-h-[520px] rounded-xl overflow-hidden bg-white dark:bg-[#0c0e13] ring-1 ring-gray-200 dark:ring-white/[0.06]">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 block w-full h-full touch-none select-none cursor-crosshair"
          aria-label="Bug Hunt game board"
          role="img"
        />

        {phase !== "playing" && (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-white/70 dark:bg-[#0a0a0f]/70 backdrop-blur-sm">
            <div className="max-w-sm text-center">
              {phase === "idle" && (
                <>
                  <h2 className="text-2xl font-display font-semibold tracking-[-0.02em] text-gray-900 dark:text-white">
                    Bug Hunt
                  </h2>
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                    Bugs are crawling toward production. Squash them before they ship. It gets harder every{" "}
                    {LEVEL_SECONDS} seconds.
                  </p>
                  <ul className="mt-5 space-y-2 text-left text-sm text-gray-600 dark:text-gray-300">
                    <li className="flex items-center gap-3">
                      <span className="w-3 h-3 rounded-full bg-error-500 shrink-0" />
                      <span>Bugs: click to squash. Chain them quickly for a combo.</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <span className="w-3 h-3 rounded bg-primary-500 shrink-0" />
                      <span>Features: leave them alone. They ship for bonus points.</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <span className="w-3 h-3 rounded-full bg-warning-500 shrink-0" />
                      <span>Hotfix: click to clear every bug on screen.</span>
                    </li>
                  </ul>
                </>
              )}
              {phase === "paused" && (
                <h2 className="text-2xl font-display font-semibold tracking-[-0.02em] text-gray-900 dark:text-white">
                  Paused
                </h2>
              )}
              {phase === "over" && (
                <>
                  <h2 className="text-2xl font-display font-semibold tracking-[-0.02em] text-gray-900 dark:text-white">
                    Production is down
                  </h2>
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                    You reached <span className="font-semibold text-gray-900 dark:text-white">level {hud.level}</span> and scored{" "}
                    <span className="font-mono font-semibold text-gray-900 dark:text-white">{hud.score}</span>
                    {newBest ? ". A new best!" : `. Best: ${hud.best}.`}
                  </p>
                </>
              )}

              <button
                type="button"
                onClick={phase === "paused" ? togglePause : start}
                autoFocus={phase === "over"}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary-700 hover:bg-primary-800 dark:hover:bg-primary-600 text-white text-sm font-semibold transition-colors [box-shadow:inset_0_1px_0_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(16,185,129,0.35)]"
              >
                {phase === "paused" ? (
                  <>
                    <Play className="w-4 h-4" /> Resume
                  </>
                ) : phase === "over" ? (
                  <>
                    <RotateCcw className="w-4 h-4" /> Play again
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" /> Start
                  </>
                )}
              </button>
              <p className="mt-3 text-xs text-gray-400 dark:text-gray-500">
                {phase === "paused" ? "P or Esc to resume" : "Space to start · P to pause"}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
