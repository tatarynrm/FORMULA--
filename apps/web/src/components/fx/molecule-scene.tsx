'use client';

import { type ReactNode, useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';

interface MoleculeSceneProps {
  /** Підпис для читалок з екрана: сцена це картинка, а не інтерфейс. */
  label: string;
  className?: string;
  /** Те, що лежить поверх малюнка: плашки, печатка. */
  children?: ReactNode;
}

interface Atom {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  tone: number;
}

/** Бензольне кільце: шість атомів, подвійні звʼязки всередині й кілька замісників. */
interface Ring {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  /** Наскільки сильно кільце зміщується за курсором, це дає глибину. */
  depth: number;
}

interface Palette {
  pink: string;
  blue: string;
  ink: string;
}

const TAU = Math.PI * 2;
const BOND_RANGE = 118;
const CURSOR_RANGE = 150;

function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const pick = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    pink: pick('--primary', '#e4739f'),
    blue: pick('--accent-blue', '#5b53d9'),
    ink: pick('--foreground', '#25283a'),
  };
}

/** `#e4739f` -> `rgba(228, 115, 159, 0.4)`; кольори токенів заведені hex-ом. */
function withAlpha(hex: string, alpha: number): string {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? [...value].map((c) => c + c).join('') : value;
  const number = Number.parseInt(full, 16);
  if (Number.isNaN(number)) return hex;
  return `rgba(${(number >> 16) & 255}, ${(number >> 8) & 255}, ${number & 255}, ${alpha})`;
}

function buildScene(width: number, height: number) {
  const side = Math.min(width, height);
  const count = Math.round(Math.min(40, Math.max(16, (width * height) / 11000)));
  const atoms: Atom[] = Array.from({ length: count }, (_, index) => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: (Math.random() - 0.5) * 0.28,
    vy: (Math.random() - 0.5) * 0.28,
    r: 1.8 + Math.random() * 2.6,
    tone: index % 3,
  }));
  const ring = (x: number, y: number, size: number, spin: number, depth: number): Ring => ({
    x: x * width,
    y: y * height,
    vx: (Math.random() - 0.5) * 0.12,
    vy: (Math.random() - 0.5) * 0.12,
    size: size * side,
    angle: Math.random() * TAU,
    spin,
    depth,
  });
  const rings = [
    ring(0.5, 0.5, 0.2, 0.07, 1),
    ring(0.2, 0.24, 0.12, -0.1, 0.6),
    ring(0.8, 0.74, 0.14, 0.09, 0.8),
    ring(0.82, 0.2, 0.07, -0.13, 0.4),
  ];
  return { atoms, rings };
}

/**
 * Інтерактивна «хімічна» сцена для першого екрана: дрейфуючі атоми зі звʼязками, що світяться
 * біля курсора, і кільця, які повільно обертаються. Малюється на canvas, зупиняється, коли її не
 * видно, а для тих, хто просить менше руху, лишається одним нерухомим кадром.
 */
export function MoleculeScene({ label, className, children }: MoleculeSceneProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!box || !canvas || !ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let palette = readPalette();
    let width = 0;
    let height = 0;
    let atoms: Atom[] = [];
    let rings: Ring[] = [];
    let frame = 0;
    let visible = false;
    let last = 0;
    // Курсор: цільова й згладжена позиції та «сила», яка плавно росте й спадає.
    const mouse = { tx: 0, ty: 0, x: 0, y: 0, power: 0, target: 0 };

    function draw() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      if (mouse.power > 0.01) {
        const halo = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 190);
        halo.addColorStop(0, withAlpha(palette.pink, 0.22 * mouse.power));
        halo.addColorStop(1, withAlpha(palette.pink, 0));
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, width, height);
      }

      // Звʼязки між атомами: чим ближче, тим чіткіші, а біля курсора рожеві.
      ctx.lineWidth = 1;
      for (let i = 0; i < atoms.length; i += 1) {
        const a = atoms[i];
        if (!a) continue;
        for (let j = i + 1; j < atoms.length; j += 1) {
          const b = atoms[j];
          if (!b) continue;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distance = Math.hypot(dx, dy);
          if (distance > BOND_RANGE) continue;
          const closeness = 1 - distance / BOND_RANGE;
          const toMouse = Math.hypot((a.x + b.x) / 2 - mouse.x, (a.y + b.y) / 2 - mouse.y);
          const glow = toMouse < CURSOR_RANGE ? (1 - toMouse / CURSOR_RANGE) * mouse.power : 0;
          ctx.strokeStyle =
            glow > 0.05
              ? withAlpha(palette.pink, Math.min(0.9, closeness * 0.5 + glow * 0.6))
              : withAlpha(palette.ink, closeness * 0.22);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      const tones = [palette.pink, palette.blue, palette.ink];
      for (const atom of atoms) {
        const color = tones[atom.tone] ?? palette.ink;
        ctx.fillStyle = withAlpha(color, 0.13);
        ctx.beginPath();
        ctx.arc(atom.x, atom.y, atom.r * 2.6, 0, TAU);
        ctx.fill();
        ctx.fillStyle = withAlpha(color, 0.9);
        ctx.beginPath();
        ctx.arc(atom.x, atom.y, atom.r, 0, TAU);
        ctx.fill();
      }

      const shiftX = ((mouse.x - width / 2) / width) * mouse.power;
      const shiftY = ((mouse.y - height / 2) / height) * mouse.power;

      for (const ring of rings) {
        const cx = ring.x + shiftX * ring.depth * 38;
        const cy = ring.y + shiftY * ring.depth * 38;
        const points = Array.from({ length: 6 }, (_, k) => {
          const angle = ring.angle + (k * TAU) / 6;
          return {
            x: cx + Math.cos(angle) * ring.size,
            y: cy + Math.sin(angle) * ring.size,
            angle,
          };
        });

        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = withAlpha(palette.blue, 0.6);
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        points.forEach((p, k) => (k === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.stroke();

        // Подвійні звʼязки: короткі лінії всередині кожної другої сторони.
        ctx.strokeStyle = withAlpha(palette.blue, 0.38);
        ctx.lineWidth = 1.2;
        for (const k of [0, 2, 4]) {
          const p = points[k];
          const q = points[(k + 1) % 6];
          if (!p || !q) continue;
          const pull = 0.8;
          ctx.beginPath();
          ctx.moveTo(cx + (p.x - cx) * pull, cy + (p.y - cy) * pull);
          ctx.lineTo(cx + (q.x - cx) * pull, cy + (q.y - cy) * pull);
          ctx.stroke();
        }

        // Замісники: звʼязок назовні й маленький атом на кінці.
        for (const k of [1, 3, 5]) {
          const p = points[k];
          if (!p) continue;
          const ex = p.x + Math.cos(p.angle) * ring.size * 0.42;
          const ey = p.y + Math.sin(p.angle) * ring.size * 0.42;
          ctx.strokeStyle = withAlpha(palette.ink, 0.3);
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.fillStyle = withAlpha(palette.pink, 0.95);
          ctx.beginPath();
          ctx.arc(ex, ey, 3.2, 0, TAU);
          ctx.fill();
        }

        points.forEach((p, k) => {
          ctx.fillStyle = withAlpha(
            [palette.pink, palette.blue, palette.ink][k % 3] ?? palette.ink,
            0.95,
          );
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4.2, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        });
      }
    }

    function step(dt: number) {
      const k = dt / 16;
      mouse.x += (mouse.tx - mouse.x) * 0.12;
      mouse.y += (mouse.ty - mouse.y) * 0.12;
      mouse.power += (mouse.target - mouse.power) * 0.08;

      for (const atom of atoms) {
        // Курсор м'яко відштовхує атоми.
        const dx = atom.x - mouse.x;
        const dy = atom.y - mouse.y;
        const distance = Math.hypot(dx, dy);
        if (mouse.power > 0.05 && distance < CURSOR_RANGE && distance > 1) {
          const push = (1 - distance / CURSOR_RANGE) * 0.05 * mouse.power;
          atom.vx += (dx / distance) * push * k;
          atom.vy += (dy / distance) * push * k;
        }
        atom.vx *= 0.995;
        atom.vy *= 0.995;
        atom.x += atom.vx * k;
        atom.y += atom.vy * k;
        if (atom.x < 0 || atom.x > width) atom.vx *= -1;
        if (atom.y < 0 || atom.y > height) atom.vy *= -1;
        atom.x = Math.min(width, Math.max(0, atom.x));
        atom.y = Math.min(height, Math.max(0, atom.y));
      }

      for (const ring of rings) {
        ring.angle += ring.spin * (dt / 1000);
        ring.x += ring.vx * k;
        ring.y += ring.vy * k;
        const margin = ring.size * 1.4;
        if (ring.x < margin || ring.x > width - margin) ring.vx *= -1;
        if (ring.y < margin || ring.y > height - margin) ring.vy *= -1;
      }
    }

    function loop(time: number) {
      frame = 0;
      if (!visible || document.hidden) return;
      const dt = Math.min(40, last ? time - last : 16);
      last = time;
      step(dt);
      draw();
      frame = requestAnimationFrame(loop);
    }

    function start() {
      if (reduced || frame || !visible) return;
      last = 0;
      frame = requestAnimationFrame(loop);
    }

    function resize() {
      if (!box || !canvas || !ctx) return;
      const rect = box.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      if (width < 10 || height < 10) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ({ atoms, rings } = buildScene(width, height));
      mouse.x = mouse.tx = width / 2;
      mouse.y = mouse.ty = height / 2;
      draw();
    }

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const rect = box.getBoundingClientRect();
      mouse.tx = event.clientX - rect.left;
      mouse.ty = event.clientY - rect.top;
      mouse.target = 1;
    };
    const onLeave = () => {
      mouse.target = 0;
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(box);
    const visibility = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        if (visible) start();
      },
      { threshold: 0.05 },
    );
    visibility.observe(box);
    // Світла й темна тема міняють токени, тож кольори читаємо знову.
    const themeObserver = new MutationObserver(() => {
      palette = readPalette();
      if (reduced) draw();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    const onVisibility = () => {
      if (!document.hidden) start();
    };
    document.addEventListener('visibilitychange', onVisibility);
    box.addEventListener('pointermove', onMove);
    box.addEventListener('pointerleave', onLeave);

    resize();

    return () => {
      if (frame) cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibility.disconnect();
      themeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      box.removeEventListener('pointermove', onMove);
      box.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <div
      ref={boxRef}
      role="img"
      aria-label={label}
      className={cn(
        'fx-scene relative aspect-square w-full overflow-hidden rounded-3xl',
        className,
      )}
    >
      <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-hidden />
      {children}
    </div>
  );
}
