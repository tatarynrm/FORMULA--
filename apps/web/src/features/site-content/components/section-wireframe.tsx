import type { SiteSectionKey } from '@formula/shared';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/*
 * Схематичні мініатюри блоків сторінки. Темні штрихи це текст і картки, рожеві це акценти.
 * Вони не повторюють макет до пікселя, а лише дають змогу впізнати блок з першого погляду.
 */

const ACCENT = 'fill-primary';

function Bar({
  x,
  y,
  w,
  h = 4,
  faint = false,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  faint?: boolean;
}) {
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={h / 2}
      fill="currentColor"
      opacity={faint ? 0.3 : 0.75}
    />
  );
}

function Card({
  x,
  y,
  w,
  h,
  tone = 0.16,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  tone?: number;
}) {
  return <rect x={x} y={y} width={w} height={h} rx="4" fill="currentColor" opacity={tone} />;
}

const SHAPES: Record<SiteSectionKey, ReactNode> = {
  header: (
    <>
      <rect x="6" y="8" width="84" height="14" rx="7" fill="currentColor" opacity="0.16" />
      <circle cx="16" cy="15" r="3.5" className={ACCENT} />
      <Bar x={34} y={13.5} w={9} h={3} />
      <Bar x={46} y={13.5} w={9} h={3} />
      <Bar x={58} y={13.5} w={9} h={3} />
      <rect x="72" y="11.5" width="14" height="7" rx="3.5" className={ACCENT} />
      <Card x={6} y={30} w={84} h={22} tone={0.07} />
    </>
  ),
  hero: (
    <>
      <rect x="8" y="12" width="12" height="4" rx="2" className={ACCENT} opacity="0.55" />
      <Bar x={8} y={21} w={36} h={5} />
      <Bar x={8} y={29} w={28} h={5} />
      <Bar x={8} y={38} w={32} h={3} faint />
      <rect x="8" y="46" width="15" height="7" rx="3.5" className={ACCENT} />
      <rect
        x="26"
        y="46"
        width="15"
        height="7"
        rx="3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.5"
      />
      <rect x="52" y="9" width="38" height="44" rx="7" fill="currentColor" opacity="0.14" />
      <path
        d="M71 19l8 4.6v9.2L71 37.4 63 32.8v-9.2z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        opacity="0.7"
      />
      <circle cx="82" cy="44" r="2.4" className={ACCENT} />
      <circle cx="60" cy="42" r="2" fill="currentColor" opacity="0.6" />
    </>
  ),
  keyNumbers: (
    <>
      <rect x="6" y="18" width="84" height="26" rx="7" fill="currentColor" opacity="0.14" />
      {[18, 48, 78].map((cx) => (
        <g key={cx}>
          <rect x={cx - 9} y="24" width="18" height="6" rx="3" className={ACCENT} />
          <Bar x={cx - 11} y={35} w={22} h={3} faint />
        </g>
      ))}
    </>
  ),
  advantages: (
    <>
      <Card x={6} y={8} w={26} h={20} />
      <Card x={6} y={31} w={26} h={20} />
      <rect x="35" y="8" width="26" height="22" rx="4" className={ACCENT} opacity="0.85" />
      <rect x="43" y="13" width="10" height="20" rx="3" fill="#fff" opacity="0.9" />
      <Card x={35} y={33} w={26} h={18} />
      <Card x={64} y={8} w={26} h={20} />
      <Card x={64} y={31} w={26} h={20} />
    </>
  ),
  learningFormats: (
    <>
      <Bar x={6} y={7} w={30} h={4} />
      {[6, 36, 66].map((x) => (
        <g key={x}>
          <Card x={x} y={16} w={24} h={36} />
          <Bar x={x + 3} y={20} w={12} h={3} />
          <Bar x={x + 3} y={27} w={18} h={2.5} faint />
          <Bar x={x + 3} y={32} w={15} h={2.5} faint />
          <rect x={x + 3} y={44} width="18" height="5" rx="2.5" className={ACCENT} opacity="0.7" />
        </g>
      ))}
    </>
  ),
  aboutAuthor: (
    <>
      <rect x="6" y="9" width="36" height="42" rx="7" fill="currentColor" opacity="0.14" />
      <circle cx="24" cy="26" r="7" fill="currentColor" opacity="0.3" />
      <Bar x={50} y={13} w={22} h={5} />
      <Bar x={50} y={23} w={40} h={3} faint />
      <Bar x={50} y={29} w={38} h={3} faint />
      <Bar x={50} y={35} w={34} h={3} faint />
      {[50, 64, 78].map((x) => (
        <rect key={x} x={x} y="43" width="11" height="5" rx="2.5" className={ACCENT} />
      ))}
    </>
  ),
  trialLessons: (
    <>
      <Bar x={6} y={7} w={28} h={4} />
      {[6, 36, 66].map((x) => (
        <g key={x}>
          <Card x={x} y={16} w={24} h={22} tone={0.2} />
          <circle cx={x + 12} cy={27} r="5" className={ACCENT} />
          <path d={`M${x + 10.5} 24.5l4 2.5-4 2.5z`} fill="#fff" />
          <Bar x={x} y={43} w={16} h={3} />
          <Bar x={x} y={49} w={22} h={2.5} faint />
        </g>
      ))}
    </>
  ),
  resultsReviews: (
    <>
      <Bar x={6} y={7} w={22} h={4} />
      {[6, 36, 66].map((x) => (
        <g key={x}>
          <Card x={x} y={16} w={24} h={30} />
          <circle cx={x + 6} cy={23} r="3" className={ACCENT} />
          <Bar x={x + 12} y={21} w={9} h={3} />
          <Bar x={x + 3} y={31} w={18} h={2.5} faint />
          <Bar x={x + 3} y={36} w={14} h={2.5} faint />
        </g>
      ))}
      <rect x="6" y="49" width="84" height="6" rx="3" fill="currentColor" opacity="0.1" />
    </>
  ),
  faq: (
    <>
      <Bar x={6} y={7} w={14} h={4} />
      {[15, 26, 37, 48].map((y, index) => (
        <g key={y}>
          <rect x="6" y={y} width="84" height="8" rx="4" fill="currentColor" opacity="0.15" />
          <Bar x={11} y={y + 2.5} w={index % 2 ? 38 : 50} h={3} />
          <path
            d={`M82 ${y + 3}l2.5 2.5 2.5-2.5`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            opacity="0.6"
          />
        </g>
      ))}
    </>
  ),
  social: (
    <>
      <rect x="6" y="10" width="84" height="40" rx="8" fill="currentColor" opacity="0.1" />
      <Bar x={12} y={16} w={26} h={4} />
      {[24, 36].map((y) => (
        <g key={y}>
          <rect x="12" y={y} width="72" height="9" rx="4.5" fill="currentColor" opacity="0.16" />
          <circle cx="18" cy={y + 4.5} r="3" className={ACCENT} />
          <Bar x={25} y={y + 3} w={20} h={3} />
          <rect x="70" y={y + 2} width="12" height="5" rx="2.5" className={ACCENT} />
        </g>
      ))}
    </>
  ),
  footer: (
    <>
      <Card x={6} y={9} w={84} h={42} tone={0.1} />
      <circle cx="15" cy="17" r="3.5" className={ACCENT} />
      <Bar x={11} y={25} w={26} h={3} faint />
      {[56, 74].map((x) => (
        <g key={x}>
          <Bar x={x} y={15} w={11} h={3} />
          <Bar x={x} y={22} w={14} h={2.5} faint />
          <Bar x={x} y={28} w={12} h={2.5} faint />
          <Bar x={x} y={34} w={14} h={2.5} faint />
        </g>
      ))}
      <rect x="11" y="43" width="74" height="0.8" fill="currentColor" opacity="0.3" />
    </>
  ),
  seo: (
    <>
      <rect x="6" y="8" width="84" height="44" rx="8" fill="currentColor" opacity="0.08" />
      <circle cx="14" cy="17" r="3.5" fill="currentColor" opacity="0.45" />
      <Bar x={22} y={15.5} w={30} h={3} faint />
      <rect x="12" y="24" width="50" height="5" rx="2.5" className={ACCENT} opacity="0.9" />
      <Bar x={12} y={33} w={72} h={2.5} faint />
      <Bar x={12} y={38} w={64} h={2.5} faint />
      <Bar x={12} y={43} w={40} h={2.5} faint />
    </>
  ),
};

/** Мініатюра блоку сторінки; колір штрихів береться з `currentColor`. */
export function SectionWireframe({
  sectionKey,
  className,
}: {
  sectionKey: SiteSectionKey;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 96 60"
      className={cn('size-full', className)}
      fill="none"
      aria-hidden
      focusable="false"
    >
      {SHAPES[sectionKey]}
    </svg>
  );
}
