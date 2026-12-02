'use client';

import { SITE_SECTIONS, type SiteSectionKey } from '@formula/shared';
import { useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';
import { t } from '@/locales';

import { PAGE_ORDER } from '../editor-protocol';
import { SectionWireframe } from './section-wireframe';

export type BlockState = 'default' | 'changed' | 'unsaved';

interface PageStripProps {
  selected: SiteSectionKey;
  stateOf: (key: SiteSectionKey) => BlockState;
  onSelect: (key: SiteSectionKey) => void;
}

const TITLES = new Map(SITE_SECTIONS.map((section) => [section.key, section.title]));

/** Кольорова крапка стану блоку: змінено, не збережено, стандартний. */
export function StateDot({ state, className }: { state: BlockState; className?: string }) {
  return (
    <span
      className={cn(
        'inline-block size-2.5 rounded-full',
        state === 'changed' && 'bg-primary',
        state === 'unsaved' && 'animate-pulse bg-amber-500',
        state === 'default' && 'border-muted-foreground/60 border',
        className,
      )}
      aria-hidden
    />
  );
}

/**
 * Карта сторінки: мініатюри блоків у тому порядку, у якому вони стоять на сайті. З першого погляду
 * видно, які блоки вже змінені, а в якому є незбережені правки.
 */
export function PageStrip({ selected, stateOf, onSelect }: PageStripProps) {
  const copy = t.siteContent;
  const itemRefs = useRef(new Map<SiteSectionKey, HTMLButtonElement>());

  // Вибраний блок завжди лишається в полі зору, навіть якщо його вибрали кліком по сайту.
  useEffect(() => {
    itemRefs.current
      .get(selected)
      ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [selected]);

  return (
    <nav aria-label={copy.mapTitle} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-h3 text-foreground">{copy.mapTitle}</h2>
          <p className="text-body-sm text-text-secondary">{copy.mapHint}</p>
        </div>
        <ul className="text-body-xs text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1">
          {(['changed', 'unsaved', 'default'] as const).map((state) => (
            <li key={state} className="flex items-center gap-1.5">
              <StateDot state={state} />
              {copy.legend[state]}
            </li>
          ))}
        </ul>
      </div>

      <ol className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pt-2 pb-3">
        {PAGE_ORDER.map((item, index) => {
          const state = stateOf(item.key);
          const active = item.key === selected;
          return (
            <li key={item.key} className="shrink-0 snap-start">
              <button
                type="button"
                ref={(element) => {
                  if (element) itemRefs.current.set(item.key, element);
                  else itemRefs.current.delete(item.key);
                }}
                onClick={() => onSelect(item.key)}
                aria-current={active ? 'true' : undefined}
                className={cn(
                  'bg-surface-raised group focus-visible:ring-ring relative flex w-33 flex-col gap-2 rounded-2xl border p-2 text-left transition outline-none focus-visible:ring-[3px]',
                  active
                    ? 'border-primary ring-primary/25 -translate-y-0.5 shadow-(--shadow-lift) ring-2'
                    : 'border-input hover:border-primary/60 hover:-translate-y-0.5',
                )}
              >
                <span
                  className={cn(
                    'relative block h-16 overflow-hidden rounded-xl transition-colors',
                    active ? 'bg-primary/10 text-primary' : 'bg-secondary text-foreground/70',
                  )}
                >
                  <SectionWireframe sectionKey={item.key} />
                  <StateDot state={state} className="absolute top-2 right-2 bg-clip-padding" />
                </span>
                <span className="text-body-xs text-foreground truncate px-0.5 font-semibold">
                  {TITLES.get(item.key)}
                </span>
                <span className="text-body-xs text-muted-foreground px-0.5">
                  {item.onPage ? `${index + 1}` : copy.notOnPageShort}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
