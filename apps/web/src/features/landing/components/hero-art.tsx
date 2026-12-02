import { ArrowUpRight } from 'lucide-react';
import type { CSSProperties } from 'react';

import { MoleculeScene } from '@/components/fx/molecule-scene';

/** Плашки з формулами: прикраса, тому їх не читають з екрана. Позиція й затримка руху в кожної своя. */
const CHIPS = [
  { text: 'C₆H₁₂O₆', style: { left: '7%', top: '9%', '--d': '0s' } },
  { text: 'ATP', style: { right: '6%', top: '30%', '--d': '-2.4s' } },
  { text: 'pH 7.4', style: { left: '10%', bottom: '17%', '--d': '-4.1s' } },
  { text: 'NAD⁺', style: { right: '24%', top: '7%', '--d': '-1.2s' } },
] as const;

/** Коло з текстом, що повільно крутиться, у правому нижньому куті. */
function Seal({ text }: { text: string }) {
  return (
    <div
      className="bg-surface-raised/70 absolute right-3 bottom-3 z-3 size-28 rounded-full backdrop-blur-md md:right-5 md:bottom-5 md:size-32"
      aria-hidden
    >
      <div className="fx-seal-spin size-full">
        <svg viewBox="0 0 140 140" className="fx-seal size-full">
          <defs>
            <path id="hero-seal-circle" d="M70 70m-53 0a53 53 0 1 1 106 0a53 53 0 1 1-106 0" />
          </defs>
          <text>
            <textPath href="#hero-seal-circle" textLength="326" lengthAdjust="spacing">
              {text}
            </textPath>
          </text>
        </svg>
      </div>
      <span className="bg-primary text-primary-foreground absolute inset-[28%] grid place-items-center rounded-full">
        <ArrowUpRight className="size-5" />
      </span>
    </div>
  );
}

/** Картинка першого екрана: жива молекулярна сцена з плашками й печаткою замість порожньої рамки. */
export function HeroArt({ label, sealText }: { label: string; sealText: string }) {
  return (
    <MoleculeScene label={label} className="md:scale-[1.08]">
      {CHIPS.map((chip) => (
        <span key={chip.text} className="fx-chip" style={chip.style as CSSProperties} aria-hidden>
          <i />
          {chip.text}
        </span>
      ))}
      <Seal text={sealText} />
    </MoleculeScene>
  );
}
