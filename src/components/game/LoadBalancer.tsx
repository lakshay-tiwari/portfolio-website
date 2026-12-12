"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Load Balancer — route every request before it times out, without letting  */
/*  any server go past 100%.                                                   */
/*                                                                            */
/*  Requests queue up at the top; only the front one can be routed. Click a   */
/*  server (or press 1–4) to send it there. Servers drain their load over     */
/*  time. Overloading a server crashes it, a request that waits too long      */
/*  times out, and a sticky request sent to the wrong server loses its        */
/*  session. Each of those costs a life.                                      */
/*                                                                            */
/*  A new level every LEVEL_SECONDS: more traffic and shorter timeouts, plus  */
/*  heavy jobs (L2), maintenance (L3), a 4th server with sticky sessions      */
/*  (L4), traffic spikes (L5) and a slow node (L6).                           */
/* -------------------------------------------------------------------------- */

type Phase = "idle" | "playing" | "paused" | "over";
type ReqKind = "get" | "post" | "job";
type ServerStatus = "up" | "draining" | "maint" | "down";

type Req = { id: number; kind: ReqKind; sticky: number | null; ttl: number; maxTtl: number; x: number };
type Server = { load: number; status: ServerStatus; timer: number; slow: boolean; shake: number; pulse: number };
type Packet = { server: number; t: number };
type FloatText = { x: number; y: number; text: string; life: number; color: string };
type Banner = { title: string; subtitle: string; life: number };

type ServerView = { pct: number; status: ServerStatus; slow: boolean };
type Hud = {
  score: number;
  best: number;
  lives: number;
  streak: number;
  level: number;
  served: number;
  servers: ServerView[];
  next: string;
};

const MAX_LIVES = 3;
const LEVEL_SECONDS = 20;
const CAPACITY = 10;
const BASE_RATE = 1.7; // load units drained per second
const PAD = 16;
const GAP = 12;
const CHIP_Y = 34;
const CHIP_H = 34;
const CHIP_GAP = 8;
const ROUTER_Y = 128;
const SERVER_TOP = 182; // shared with the HTML hit areas below
const DOWN_SECONDS = 5;
const MAINT_SECONDS = 5;
const DRAIN_WARNING = 1.6;
const PACKET_SECONDS = 0.28;
const BANNER_SECONDS = 2.2;
const BEST_KEY = "load-balancer-best";

const REQ: Record<ReqKind, { size: number; label: string; points: number; width: number }> = {
  get: { size: 2, label: "GET", points: 10, width: 46 },
  post: { size: 3, label: "POST", points: 15, width: 54 },
  job: { size: 5, label: "JOB", points: 25, width: 62 },
};

const COLORS = {
  ok: "#10b981", // primary-500
  warn: "#f59e0b", // warning-500
  bad: "#ef4444", // error-500
  muted: "#9ca3af",
};
const SERVER_COLORS = ["#38bdf8", "#a78bfa", "#f472b6", "#fb923c"];

/** What each level introduces — shown in the level-up banner. */
const UNLOCKS: Record<number, string> = {
  2: "Heavy JOB requests take more capacity",
  3: "Servers now go down for maintenance",
  4: "Server 4 is online. Sticky requests must go to their server",
  5: "Watch out for traffic spikes",
  6: "One node now runs at half speed",
};

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const randInt = (n: number) => Math.floor(Math.random() * n);

const newServer = (): Server => ({ load: 0, status: "up", timer: 0, slow: false, shake: 0, pulse: 0 });

function createGame() {
  return {
    queue: [] as Req[],
    servers: [newServer(), newServer(), newServer()],
    packets: [] as Packet[],
    texts: [] as FloatText[],
    banner: null as Banner | null,
    time: 0,
    level: 1,
    spawnIn: 0.6,
    spikeIn: rand(12, 18),
    burstLeft: 0,
    burstGap: 0,
    maintIn: rand(8, 12),
    score: 0,
    lives: MAX_LIVES,
    streak: 0,
    served: 0,
    shake: 0,
    flash: 0,
    nextId: 1,
  };
}

type Game = ReturnType<typeof createGame>;

function columnRect(i: number, n: number, w: number, h: number) {
  const colW = (w - PAD * 2 - GAP * (n - 1)) / n;
  return { x: PAD + i * (colW + GAP), y: SERVER_TOP, w: colW, h: h - PAD - SERVER_TOP };
}

function multiplier(streak: number) {
  return Math.min(5, 1 + Math.floor(streak / 5));
}

function addText(g: Game, x: number, y: number, text: string, color: string) {
  g.texts.push({ x, y, text, life: 0, color });
}

function loseLife(g: Game, x: number, y: number, text: string) {
  g.lives -= 1;
  g.streak = 0;
  g.shake = 0.3;
  g.flash = 0.35;
  addText(g, x, y, text, COLORS.bad);
}

function describe(req: Req | undefined) {
  if (!req) return "Queue empty";
  const r = REQ[req.kind];
  const sticky = req.sticky !== null ? `, sticky to server ${req.sticky + 1}` : "";
  return `Next: ${r.label}, size ${r.size}${sticky}, ${Math.ceil(req.ttl)}s left`;
}

function snapshot(g: Game, best: number): Hud {
  return {
    score: g.score,
    best,
    lives: g.lives,
    streak: g.streak,
    level: g.level,
    served: g.served,
    servers: g.servers.map((s) => ({
      pct: Math.min(100, Math.round((s.load / CAPACITY) * 10) * 10),
      status: s.status,
      slow: s.slow,
    })),
    next: describe(g.queue[0]),
  };
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rad: number) {
  const r = Math.max(0, Math.min(rad, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadColor(pct: number) {
  return pct < 0.6 ? COLORS.ok : pct < 0.85 ? COLORS.warn : COLORS.bad;
}

/* -------------------------------- component ------------------------------ */

export function LoadBalancer() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game>(createGame());
  const phaseRef = useRef<Phase>("idle");
  const sizeRef = useRef({ w: 800, h: 480 });
  const bestRef = useRef(0);
  const hudKeyRef = useRef("");
  /** Schedules a frame. The loop only keeps running while playing; otherwise it draws once and sleeps. */
  const kickRef = useRef<() => void>(() => {});

  const [phase, setPhaseState] = useState<Phase>("idle");
  const [hud, setHud] = useState<Hud>(() => snapshot(gameRef.current, 0));
  const [newBest, setNewBest] = useState(false);

  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  // Push game state to React only when something visible changed.
  const syncHud = useCallback(() => {
    const snap = snapshot(gameRef.current, bestRef.current);
    const key = JSON.stringify(snap);
    if (key !== hudKeyRef.current) {
      hudKeyRef.current = key;
      setHud(snap);
    }
  }, []);

  // Load best score
  useEffect(() => {
    const stored = Number(window.localStorage.getItem(BEST_KEY) ?? 0);
    if (Number.isFinite(stored) && stored > 0) {
      bestRef.current = stored;
      syncHud();
    }
  }, [syncHud]);

  const start = useCallback(() => {
    gameRef.current = createGame();
    setNewBest(false);
    syncHud();
    setPhase("playing");
  }, [setPhase, syncHud]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === "playing") setPhase("paused");
    else if (phaseRef.current === "paused") setPhase("playing");
  }, [setPhase]);

  const endGame = useCallback(() => {
    const g = gameRef.current;
    g.flash = 0;
    g.shake = 0;
    g.banner = null;
    g.lives = 0;
    if (g.score > bestRef.current) {
      bestRef.current = g.score;
      window.localStorage.setItem(BEST_KEY, String(g.score));
      setNewBest(true);
    }
    syncHud();
    setPhase("over");
  }, [setPhase, syncHud]);

  /** Send the request at the front of the queue to server `i`. */
  const route = useCallback(
    (i: number) => {
      if (phaseRef.current !== "playing") return;
      const g = gameRef.current;
      const { w, h } = sizeRef.current;
      const n = g.servers.length;
      if (i < 0 || i >= n) return;
      const s = g.servers[i];
      const col = columnRect(i, n, w, h);
      const cx = col.x + col.w / 2;
      const req = g.queue[0];

      if (!req) {
        addText(g, cx, col.y - 10, "queue empty", COLORS.muted);
        return;
      }
      if (s.status === "down" || s.status === "maint") {
        s.shake = 0.3;
        g.streak = 0;
        addText(g, cx, col.y - 10, "offline", COLORS.warn);
        syncHud();
        return;
      }

      g.queue.shift();
      if (req.sticky !== null && req.sticky !== i) {
        loseLife(g, cx, col.y - 10, "session lost");
      } else {
        s.load += REQ[req.kind].size;
        g.packets.push({ server: i, t: 0 });
        if (s.load > CAPACITY + 1e-6) {
          s.status = "down";
          s.timer = DOWN_SECONDS;
          s.load = CAPACITY;
          loseLife(g, cx, col.y - 10, "502 overloaded");
        } else {
          g.served += 1;
          g.streak += 1;
          const pts = (REQ[req.kind].points + (g.level - 1) * 2) * multiplier(g.streak);
          g.score += pts;
          addText(g, cx, col.y - 10, `+${pts}`, COLORS.ok);
        }
      }
      syncHud();
      if (g.lives <= 0) endGame();
    },
    [endGame, syncHud],
  );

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

  // Keyboard: 1–4 to route, Space/Enter to start, P/Escape to pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA"].includes(target.tagName)) return;
      const p = phaseRef.current;
      if (p === "playing" && /^[1-4]$/.test(e.key)) {
        e.preventDefault();
        route(Number(e.key) - 1);
      } else if ((e.key === " " || e.key === "Enter") && (p === "idle" || p === "over")) {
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
  }, [start, togglePause, route]);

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

    const spawn = (g: Game, w: number) => {
      const L = g.level;
      const heavy = L >= 2 ? Math.min(0.4, 0.15 + 0.04 * (L - 2)) : 0;
      const roll = Math.random();
      const kind: ReqKind = roll < heavy ? "job" : roll < heavy + 0.3 ? "post" : "get";
      const up = g.servers.map((s, i) => (s.status === "up" ? i : -1)).filter((i) => i >= 0);
      const stickyChance = L >= 4 ? Math.min(0.45, 0.25 + 0.03 * (L - 4)) : 0;
      const sticky = up.length > 0 && Math.random() < stickyChance ? up[randInt(up.length)] : null;
      const ttl = Math.max(3.2, 7.5 - 0.45 * (L - 1));
      g.queue.push({ id: g.nextId++, kind, sticky, ttl, maxTtl: ttl, x: w + 20 });
    };

    const update = (dt: number) => {
      const g = gameRef.current;
      const { w } = sizeRef.current;
      g.time += dt;

      // Level up
      const level = 1 + Math.floor(g.time / LEVEL_SECONDS);
      if (level > g.level) {
        g.level = level;
        let subtitle = UNLOCKS[level] ?? "More traffic, shorter timeouts";
        if (level >= 4 && g.servers.length < 4) g.servers.push(newServer());
        if (level >= 6) {
          const k = randInt(g.servers.length);
          g.servers.forEach((s, i) => (s.slow = i === k));
          if (level > 6) subtitle += ` · srv-${k + 1} is slow`;
        }
        if (level % 3 === 0 && g.lives < MAX_LIVES) {
          g.lives += 1;
          subtitle += " · +1 life";
        }
        g.banner = { title: `Level ${level}`, subtitle, life: 0 };
      }

      // Steady traffic — the gap between requests shrinks every level
      g.spawnIn -= dt;
      if (g.spawnIn <= 0) {
        g.spawnIn = Math.max(0.3, 1.25 * Math.pow(0.88, g.level - 1)) * rand(0.8, 1.2);
        spawn(g, w);
      }

      // Traffic spikes
      if (g.level >= 5) {
        g.spikeIn -= dt;
        if (g.spikeIn <= 0) {
          g.spikeIn = rand(12, 18);
          g.burstLeft = 4 + Math.floor(g.level / 2);
          g.burstGap = 0;
          addText(g, w / 2, CHIP_Y + CHIP_H + 26, "traffic spike!", COLORS.warn);
        }
        if (g.burstLeft > 0) {
          g.burstGap -= dt;
          if (g.burstGap <= 0) {
            spawn(g, w);
            g.burstLeft -= 1;
            g.burstGap = 0.16;
          }
        }
      }

      // Maintenance windows (one server at a time, with a warning first)
      if (g.level >= 3 && !g.servers.some((s) => s.status === "draining" || s.status === "maint")) {
        g.maintIn -= dt;
        if (g.maintIn <= 0) {
          const up = g.servers.map((s, i) => (s.status === "up" ? i : -1)).filter((i) => i >= 0);
          if (up.length > 1) {
            const s = g.servers[up[randInt(up.length)]];
            s.status = "draining";
            s.timer = DRAIN_WARNING;
          }
          g.maintIn = rand(9, 14);
        }
      }

      // Servers drain load and move through their status timers
      for (const s of g.servers) {
        if (s.status !== "down") s.load = Math.max(0, s.load - BASE_RATE * (s.slow ? 0.5 : 1) * dt);
        if (s.status !== "up") {
          s.timer -= dt;
          if (s.timer <= 0) {
            if (s.status === "draining") {
              s.status = "maint";
              s.timer = MAINT_SECONDS;
            } else {
              if (s.status === "down") s.load = 0;
              s.status = "up";
            }
          }
        }
        s.shake = Math.max(0, s.shake - dt);
        s.pulse = Math.max(0, s.pulse - dt * 4);
      }

      // Queue: slide chips into place and count down every timeout
      let slot = PAD;
      for (const r of g.queue) {
        r.x += (slot - r.x) * Math.min(1, dt * 12);
        slot += REQ[r.kind].width + CHIP_GAP;
        r.ttl -= dt;
      }
      if (g.queue.some((r) => r.ttl <= 0)) {
        for (const r of g.queue) {
          if (r.ttl <= 0) loseLife(g, r.x + REQ[r.kind].width / 2, CHIP_Y + CHIP_H + 16, "timeout");
        }
        g.queue = g.queue.filter((r) => r.ttl > 0);
      }

      for (const p of g.packets) {
        p.t += dt / PACKET_SECONDS;
        if (p.t >= 1 && g.servers[p.server]) g.servers[p.server].pulse = 1;
      }
      g.packets = g.packets.filter((p) => p.t < 1);

      for (const t of g.texts) {
        t.life += dt;
        t.y -= 30 * dt;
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
      const ink = dark ? "#ffffff" : "#111827";
      const muted = dark ? "rgba(255,255,255,0.45)" : "rgba(15,23,42,0.5)";
      const faint = dark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.06)";
      const hair = dark ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.14)";
      const n = g.servers.length;

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      if (g.shake > 0) ctx.translate(rand(-4, 4) * g.shake * 3, rand(-4, 4) * g.shake * 3);

      // Dot grid
      ctx.fillStyle = dark ? "rgba(255,255,255,0.035)" : "rgba(15,23,42,0.05)";
      for (let y = 12; y < h; y += 24) for (let x = 12; x < w; x += 24) ctx.fillRect(x, y, 1.5, 1.5);

      // Queue lane
      ctx.fillStyle = dark ? "rgba(255,255,255,0.025)" : "rgba(15,23,42,0.025)";
      roundedRect(ctx, PAD - 6, CHIP_Y - 8, w - PAD * 2 + 12, CHIP_H + 16, 12);
      ctx.fill();
      ctx.textBaseline = "middle";
      ctx.font = `10px ${FONT.mono}`;
      ctx.textAlign = "right";
      ctx.fillStyle = muted;
      ctx.fillText(`incoming · ${g.queue.length} queued`, w - PAD, 14);

      // Request chips (only the front one can be routed)
      let hidden = 0;
      g.queue.forEach((r, k) => {
        const spec = REQ[r.kind];
        if (k > 0 && r.x + spec.width > w - PAD - 34) {
          hidden += 1;
          return;
        }
        const x = r.x;
        const head = k === 0;
        const frac = Math.max(0, r.ttl / r.maxTtl);

        if (head) {
          ctx.textAlign = "left";
          ctx.font = `600 10px ${FONT.mono}`;
          ctx.fillStyle = COLORS.ok;
          ctx.fillText("next", x, 14);
        }
        ctx.fillStyle = dark ? "rgba(255,255,255,0.06)" : "#ffffff";
        roundedRect(ctx, x, CHIP_Y, spec.width, CHIP_H, 8);
        ctx.fill();
        ctx.lineWidth = head ? 2 : 1;
        ctx.strokeStyle = r.sticky !== null ? SERVER_COLORS[r.sticky] : head ? COLORS.ok : hair;
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.font = `600 11px ${FONT.mono}`;
        ctx.fillStyle = r.kind === "job" ? COLORS.warn : ink;
        ctx.fillText(spec.label, x + spec.width / 2, CHIP_Y + CHIP_H / 2 - 3);

        // Timeout bar
        ctx.fillStyle = faint;
        roundedRect(ctx, x + 6, CHIP_Y + CHIP_H - 8, spec.width - 12, 3, 1.5);
        ctx.fill();
        ctx.fillStyle = frac > 0.5 ? COLORS.ok : frac > 0.25 ? COLORS.warn : COLORS.bad;
        roundedRect(ctx, x + 6, CHIP_Y + CHIP_H - 8, (spec.width - 12) * frac, 3, 1.5);
        ctx.fill();

        // Sticky badge
        if (r.sticky !== null) {
          ctx.fillStyle = SERVER_COLORS[r.sticky];
          ctx.beginPath();
          ctx.arc(x + spec.width - 1, CHIP_Y + 1, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.font = `700 9px ${FONT.mono}`;
          ctx.fillText(String(r.sticky + 1), x + spec.width - 1, CHIP_Y + 1.5);
        }
      });
      if (hidden > 0) {
        ctx.textAlign = "right";
        ctx.font = `600 11px ${FONT.mono}`;
        ctx.fillStyle = muted;
        ctx.fillText(`+${hidden}`, w - PAD, CHIP_Y + CHIP_H / 2);
      }

      // Router and links
      const head = g.queue[0];
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = hair;
      ctx.beginPath();
      ctx.moveTo(w / 2, CHIP_Y + CHIP_H + 8);
      ctx.lineTo(w / 2, ROUTER_Y - 14);
      ctx.stroke();
      for (let i = 0; i < n; i++) {
        const col = columnRect(i, n, w, h);
        const s = g.servers[i];
        const highlight = head?.sticky === i;
        ctx.strokeStyle = highlight ? SERVER_COLORS[i] : s.status === "down" || s.status === "maint" ? faint : hair;
        ctx.lineWidth = highlight ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(w / 2, ROUTER_Y + 14);
        ctx.lineTo(col.x + col.w / 2, SERVER_TOP);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      ctx.fillStyle = dark ? "#0c0e13" : "#ffffff";
      ctx.beginPath();
      ctx.arc(w / 2, ROUTER_Y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.ok;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.font = `700 9px ${FONT.mono}`;
      ctx.fillStyle = COLORS.ok;
      ctx.fillText("LB", w / 2, ROUTER_Y + 0.5);

      // Packets in flight
      for (const p of g.packets) {
        if (p.server >= n) continue;
        const col = columnRect(p.server, n, w, h);
        const e = 1 - (1 - p.t) * (1 - p.t);
        const px = w / 2 + (col.x + col.w / 2 - w / 2) * e;
        const py = ROUTER_Y + (SERVER_TOP + 10 - ROUTER_Y) * e;
        ctx.fillStyle = COLORS.ok;
        roundedRect(ctx, px - 7, py - 5, 14, 10, 3);
        ctx.fill();
      }

      // Servers
      for (let i = 0; i < n; i++) {
        const s = g.servers[i];
        const col = columnRect(i, n, w, h);
        const x = col.x + (s.shake > 0 ? Math.sin(t * 80) * 4 * (s.shake / 0.3) : 0);
        const pct = Math.min(1, s.load / CAPACITY);
        const offline = s.status === "down" || s.status === "maint";

        ctx.fillStyle = dark ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.7)";
        roundedRect(ctx, x, col.y, col.w, col.h, 12);
        ctx.fill();
        if (s.status === "draining") {
          ctx.strokeStyle = `rgba(245,158,11,${0.45 + 0.45 * Math.abs(Math.sin(t * 8))})`;
          ctx.lineWidth = 1.5;
        } else if (s.status === "down") {
          ctx.strokeStyle = "rgba(239,68,68,0.6)";
          ctx.lineWidth = 1.5;
        } else {
          ctx.strokeStyle = hair;
          ctx.lineWidth = 1;
        }
        ctx.stroke();

        // Load meter
        const ix = x + 8;
        const iy = col.y + 26;
        const iw = col.w - 16;
        const ih = col.h - 26 - 28;
        ctx.fillStyle = faint;
        roundedRect(ctx, ix, iy, iw, ih, 6);
        ctx.fill();
        const fh = ih * pct;
        if (fh > 0.5) {
          ctx.fillStyle = loadColor(pct);
          ctx.globalAlpha = offline ? 0.35 : 0.85;
          roundedRect(ctx, ix, iy + ih - fh, iw, fh, 6);
          ctx.fill();
          if (s.pulse > 0) {
            ctx.fillStyle = "#ffffff";
            ctx.globalAlpha = s.pulse * 0.25;
            roundedRect(ctx, ix, iy + ih - fh, iw, fh, 6);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }

        ctx.textAlign = "center";
        ctx.font = `600 11px ${FONT.mono}`;
        ctx.fillStyle = pct >= 0.6 ? loadColor(pct) : muted;
        ctx.fillText(`${Math.round(pct * 100)}%`, x + col.w / 2, col.y + 14);

        // Status overlays
        if (s.status === "maint") {
          ctx.save();
          roundedRect(ctx, ix, iy, iw, ih, 6);
          ctx.clip();
          ctx.strokeStyle = dark ? "rgba(255,255,255,0.07)" : "rgba(15,23,42,0.08)";
          ctx.lineWidth = 6;
          for (let d = -ih; d < iw + ih; d += 16) {
            ctx.beginPath();
            ctx.moveTo(ix + d, iy);
            ctx.lineTo(ix + d - ih, iy + ih);
            ctx.stroke();
          }
          ctx.restore();
          ctx.font = `600 11px ${FONT.mono}`;
          ctx.fillStyle = muted;
          ctx.fillText("maint", x + col.w / 2, iy + ih / 2 - 8);
          ctx.fillText(`${Math.ceil(s.timer)}s`, x + col.w / 2, iy + ih / 2 + 8);
        } else if (s.status === "down") {
          ctx.font = `700 15px ${FONT.mono}`;
          ctx.fillStyle = COLORS.bad;
          ctx.fillText("502", x + col.w / 2, iy + ih / 2 - 8);
          ctx.font = `600 11px ${FONT.mono}`;
          ctx.fillText(`${Math.ceil(s.timer)}s`, x + col.w / 2, iy + ih / 2 + 10);
        } else if (s.status === "draining") {
          ctx.font = `600 10px ${FONT.mono}`;
          ctx.fillStyle = COLORS.warn;
          ctx.fillText("maint soon", x + col.w / 2, iy + 12);
        }

        // Label: colour dot (matches sticky badges), name, slow tag
        const label = s.slow ? `srv-${i + 1} slow` : `srv-${i + 1}`;
        ctx.font = `10px ${FONT.mono}`;
        const lw = ctx.measureText(label).width;
        const ly = col.y + col.h - 14;
        const lx = x + col.w / 2 - (lw + 10) / 2;
        ctx.fillStyle = SERVER_COLORS[i];
        ctx.beginPath();
        ctx.arc(lx + 3, ly, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.textAlign = "left";
        ctx.fillStyle = s.slow ? COLORS.warn : muted;
        ctx.fillText(label, lx + 10, ly);
      }

      // Floating text
      ctx.textAlign = "center";
      ctx.font = `600 12px ${FONT.mono}`;
      for (const ft of g.texts) {
        ctx.globalAlpha = 1 - ft.life / 0.9;
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, Math.min(Math.max(ft.x, 56), w - 56), ft.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // Level-up banner (on a backing pill so it reads over the servers)
      if (g.banner) {
        const b = g.banner;
        const fadeIn = Math.min(1, b.life / 0.25);
        const fadeOut = Math.min(1, (BANNER_SECONDS - b.life) / 0.4);
        const a = Math.max(0, Math.min(fadeIn, fadeOut));
        const cy = SERVER_TOP + (h - SERVER_TOP) * 0.42;
        ctx.globalAlpha = a;
        ctx.font = `14px ${FONT.sans}`;
        const bw = Math.min(w - 24, Math.max(160, ctx.measureText(b.subtitle).width + 40));
        ctx.fillStyle = dark ? "rgba(12,14,19,0.92)" : "rgba(255,255,255,0.95)";
        roundedRect(ctx, w / 2 - bw / 2, cy - 34, bw, 70, 14);
        ctx.fill();
        ctx.strokeStyle = hair;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.fillStyle = ink;
        ctx.font = `600 24px ${FONT.display}`;
        ctx.fillText(b.title, w / 2, cy - 10);
        ctx.fillStyle = muted;
        ctx.font = `13px ${FONT.sans}`;
        ctx.fillText(b.subtitle, w / 2, cy + 16, bw - 20);
        ctx.globalAlpha = 1;
      }

      if (g.flash > 0) {
        ctx.fillStyle = COLORS.bad;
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

    kick();
    return () => {
      cancelAnimationFrame(raf);
      themeObserver.disconnect();
      kickRef.current = () => {};
    };
  }, [endGame, syncHud]);

  const active = phase === "playing" || phase === "paused";
  const mult = multiplier(hud.streak);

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
          {mult > 1 && phase === "playing" && (
            <span className="text-primary-600 dark:text-primary-400 font-semibold">×{mult}</span>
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
      <div
        ref={wrapRef}
        className="relative w-full aspect-[50/31] min-h-[380px] max-h-[520px] rounded-xl overflow-hidden bg-white dark:bg-[#0c0e13] ring-1 ring-gray-200 dark:ring-white/[0.06]"
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 block w-full h-full touch-none select-none"
          aria-hidden="true"
        />

        <p data-next className="sr-only">
          {hud.next}
        </p>

        {/* Server hit areas: real buttons laid over the canvas columns (same PAD/GAP/SERVER_TOP) */}
        <div className="absolute left-4 right-4 bottom-4 flex gap-3" style={{ top: SERVER_TOP }}>
          {hud.servers.map((sv, i) => (
            <button
              key={i}
              type="button"
              data-server={i}
              tabIndex={phase === "playing" ? 0 : -1}
              aria-label={`Route next request to server ${i + 1}: ${sv.pct}% load${
                sv.status === "up" ? "" : `, ${sv.status}`
              }${sv.slow ? ", slow" : ""}`}
              onPointerDown={(e) => {
                e.preventDefault();
                route(i);
              }}
              onClick={(e) => {
                // Keyboard activation only (pointer already handled on pointerdown)
                if (e.detail === 0) route(i);
              }}
              className="flex-1 rounded-xl cursor-pointer touch-manipulation select-none hover:bg-gray-900/[0.03] dark:hover:bg-white/[0.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 transition-colors"
            />
          ))}
        </div>

        {phase !== "playing" && (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-white/70 dark:bg-[#0a0a0f]/70 backdrop-blur-sm">
            <div className="max-w-sm text-center">
              {phase === "idle" && (
                <>
                  <h2 className="text-2xl font-display font-semibold tracking-[-0.02em] text-gray-900 dark:text-white">
                    Load Balancer
                  </h2>
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                    Requests are queuing up. Route each one to a server before it times out. It gets harder every{" "}
                    {LEVEL_SECONDS} seconds.
                  </p>
                  <ul className="mt-5 space-y-2 text-left text-sm text-gray-600 dark:text-gray-300">
                    <li className="flex items-center gap-3">
                      <span className="w-3 h-3 rounded bg-primary-500 shrink-0" />
                      <span>Click a server, or press 1–4, to send it the next request.</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <span className="w-3 h-3 rounded-full bg-error-500 shrink-0" />
                      <span>Push a server past 100% and it crashes. Requests that wait too long time out.</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <span className="w-3 h-3 rounded-full bg-warning-500 shrink-0" />
                      <span>Later: heavy jobs, maintenance, sticky sessions and traffic spikes.</span>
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
                    The cluster is down
                  </h2>
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                    You served <span className="font-semibold text-gray-900 dark:text-white">{hud.served} requests</span>, reached{" "}
                    <span className="font-semibold text-gray-900 dark:text-white">level {hud.level}</span> and scored{" "}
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
