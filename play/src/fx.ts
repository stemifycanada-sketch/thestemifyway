/**
 * Effects: spark particles on a canvas overlay, and small synthesised sounds.
 * Both are optional layers. If the canvas or audio is unavailable, or the
 * viewer prefers reduced motion, the game plays exactly the same without them.
 */

export interface Point {
  x: number;
  y: number;
}

interface Particle {
  /** Flight along a curve from `from` to `to`, or free fall when `to` is null. */
  from: Point;
  to: Point | null;
  control: Point;
  vx: number;
  vy: number;
  x: number;
  y: number;
  size: number;
  spin: number;
  angle: number;
  color: string;
  born: number;
  delay: number;
  life: number;
  onArrive?: () => void;
  arrived: boolean;
}

const SPARK_COLORS = ['#fd4304', '#ffc531', '#ff8a3c', '#ffffff'];
const CONFETTI_COLORS = ['#fd4304', '#ffc531', '#3b5fc0', '#23805a', '#7d55b8', '#ffffff'];

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeInOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Four-point spark, the shape in the Stemify wordmark. */
function drawSpark(ctx: CanvasRenderingContext2D, size: number): void {
  const r = size;
  const pinch = size * 0.22;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(pinch, -pinch, r, 0);
  ctx.quadraticCurveTo(pinch, pinch, 0, r);
  ctx.quadraticCurveTo(-pinch, pinch, -r, 0);
  ctx.quadraticCurveTo(-pinch, -pinch, 0, -r);
  ctx.closePath();
  ctx.fill();
}

class Effects {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private particles: Particle[] = [];
  private frame = 0;
  private dpr = 1;

  /** Attach to a full-screen canvas. Safe to call again with a new element. */
  attach(canvas: HTMLCanvasElement | null): void {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.resize();
  }

  resize(): void {
    if (!this.canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(window.innerWidth * this.dpr);
    this.canvas.height = Math.round(window.innerHeight * this.dpr);
  }

  /** Sparks that fly from where the answer was to the spark counter. */
  flyTo(from: Point, to: Point, count: number, onFirstArrive?: () => void): void {
    if (!this.ctx || prefersReducedMotion()) {
      onFirstArrive?.();
      return;
    }
    const now = performance.now();
    for (let i = 0; i < count; i++) {
      const spread = 70 + Math.random() * 60;
      const angle = Math.random() * Math.PI * 2;
      this.particles.push({
        from: { x: from.x + (Math.random() - 0.5) * 30, y: from.y + (Math.random() - 0.5) * 20 },
        to,
        control: { x: from.x + Math.cos(angle) * spread, y: from.y + Math.sin(angle) * spread - 40 },
        vx: 0,
        vy: 0,
        x: from.x,
        y: from.y,
        size: 5 + Math.random() * 6,
        spin: (Math.random() - 0.5) * 0.3,
        angle: Math.random() * Math.PI,
        color: SPARK_COLORS[i % SPARK_COLORS.length] as string,
        born: now,
        delay: i * 22,
        life: 520 + Math.random() * 160,
        onArrive: i === 0 ? onFirstArrive : undefined,
        arrived: false,
      });
    }
    this.start();
  }

  /** A burst that falls under gravity, for stars and mastery moments. */
  confetti(origin: Point, count: number): void {
    if (!this.ctx || prefersReducedMotion()) return;
    const now = performance.now();
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
      const speed = 5 + Math.random() * 9;
      this.particles.push({
        from: origin,
        to: null,
        control: origin,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        x: origin.x,
        y: origin.y,
        size: 4 + Math.random() * 6,
        spin: (Math.random() - 0.5) * 0.4,
        angle: Math.random() * Math.PI,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length] as string,
        born: now,
        delay: Math.random() * 120,
        life: 1300 + Math.random() * 700,
        arrived: false,
      });
    }
    this.start();
  }

  private start(): void {
    if (this.frame === 0) this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) {
      this.particles = [];
      this.frame = 0;
      return;
    }
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const alive: Particle[] = [];
    for (const p of this.particles) {
      const age = now - p.born - p.delay;
      if (age < 0) {
        alive.push(p);
        continue;
      }
      const t = age / p.life;
      if (t >= 1) {
        if (!p.arrived) p.onArrive?.();
        continue;
      }

      let alpha = 1;
      let scale = 1;
      if (p.to) {
        const e = easeInOut(t);
        const inv = 1 - e;
        p.x = inv * inv * p.from.x + 2 * inv * e * p.control.x + e * e * p.to.x;
        p.y = inv * inv * p.from.y + 2 * inv * e * p.control.y + e * e * p.to.y;
        scale = t < 0.15 ? t / 0.15 : 1 - Math.max(0, t - 0.75) * 2.4;
        if (t > 0.92 && !p.arrived) {
          p.arrived = true;
          p.onArrive?.();
        }
      } else {
        p.vy += 0.32;
        p.vx *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        alpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      }
      p.angle += p.spin;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      drawSpark(ctx, p.size * Math.max(0.1, scale));
      ctx.restore();
      alive.push(p);
    }

    this.particles = alive;
    this.frame = alive.length > 0 ? requestAnimationFrame(this.tick) : 0;
    if (alive.length === 0) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
}

export const effects = new Effects();

/** The centre of an element on screen, for aiming particles. */
export function centreOf(element: Element | null): Point {
  if (!element) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/* ---------- Sound ---------- */

type Wave = 'sine' | 'triangle' | 'square';

class Sound {
  private ctx: AudioContext | null = null;
  enabled = true;

  /** Browsers only allow audio after a tap or key press, so this is called from those handlers. */
  private context(): AudioContext | null {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return null;
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(freq: number, start: number, length: number, volume: number, wave: Wave = 'triangle'): void {
    const ctx = this.context();
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + start;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + length + 0.03);
    } catch {
      // Audio is a nicety. Ignore failures.
    }
  }

  tap(): void {
    this.tone(520, 0, 0.05, 0.03, 'sine');
  }

  /** Two rising notes. The pitch climbs with the streak, up to an octave. */
  correct(combo: number): void {
    const step = Math.min(Math.max(combo - 1, 0), 7);
    const base = 523.25 * 2 ** (step / 12);
    this.tone(base, 0, 0.14, 0.07);
    this.tone(base * 1.5, 0.08, 0.22, 0.07);
  }

  /** A soft low note. Deliberately not a buzzer. */
  notYet(): void {
    this.tone(196, 0, 0.22, 0.05, 'sine');
    this.tone(174.6, 0.1, 0.26, 0.04, 'sine');
  }

  star(index: number): void {
    this.tone([659.25, 783.99, 987.77][index] ?? 987.77, 0, 0.25, 0.07);
  }

  fanfare(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => this.tone(freq, i * 0.09, 0.3, 0.06));
  }
}

export const sound = new Sound();

export function buzz(ms: number): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // Not supported here.
  }
}
