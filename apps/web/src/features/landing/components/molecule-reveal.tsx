'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import { ImageSlot } from '@/components/common/image-slot';

const GRID = 14;
const tiles = Array.from({ length: GRID * GRID }, (_, index) => {
  const col = index % GRID;
  const row = Math.floor(index / GRID);
  const jitter = ((index * 37) % 11) - 5;
  const cell = 100 / GRID;
  return {
    index,
    x: col * cell,
    y: row * cell,
    delay: `${((col * 13 + row * 7) % 37) * 28}ms`,
    shift: `${(col - 6.5) * 19 + jitter}px ${(row - 6.5) * 19 - jitter}px`,
  };
});

/** The image begins behind a molecular tile field; the tiles scatter once the section enters view. */
export function MoleculeReveal({ label, src }: { label: string; src: string | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setRevealed(true);
        observer.disconnect();
      },
      { threshold: 0.2, rootMargin: '0px 0px -8% 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`molecule-reveal relative isolate overflow-hidden rounded-[28px] ${revealed ? 'is-revealed' : ''}`}
    >
      <ImageSlot label={label} src={src ?? undefined} className="aspect-square md:aspect-10/9" />
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="molecule-reveal__field pointer-events-none absolute inset-0 size-full"
      >
        <rect className="molecule-reveal__veil" width="100" height="100" />
        <g className="molecule-reveal__tiles">
          {tiles.map((tile) => (
            <rect
              key={tile.index}
              x={tile.x + 0.2}
              y={tile.y + 0.2}
              width="6.82"
              height="6.82"
              rx="1.05"
              style={{ '--tile-delay': tile.delay, '--tile-shift': tile.shift } as CSSProperties}
            />
          ))}
        </g>
        <g className="molecule-reveal__bonds" fill="none" strokeLinecap="round">
          <path d="M12 18 25 25 36 13 49 22 63 11 78 18 88 9M8 55 20 47 34 59 49 49 62 59 76 48 91 56M15 83 28 73 42 84 57 73 71 84 84 73" />
          <path d="m25 25 9 34m15-37v27m13-38v48M20 47l8 26m34-14 9 25m7-36 6 25" />
        </g>
        <g className="molecule-reveal__atoms">
          {[
            [12, 18],
            [25, 25],
            [36, 13],
            [49, 22],
            [63, 11],
            [78, 18],
            [88, 9],
            [8, 55],
            [20, 47],
            [34, 59],
            [49, 49],
            [62, 59],
            [76, 48],
            [91, 56],
            [15, 83],
            [28, 73],
            [42, 84],
            [57, 73],
            [71, 84],
            [84, 73],
          ].map(([cx, cy], index) => (
            <circle key={index} cx={cx} cy={cy} r={index % 4 === 0 ? 1.25 : 0.85} />
          ))}
        </g>
      </svg>
    </div>
  );
}
