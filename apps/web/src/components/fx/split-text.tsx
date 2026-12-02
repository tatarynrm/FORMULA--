'use client';

import { type CSSProperties, type ElementType } from 'react';

import { useInView } from '@/hooks/use-in-view';

interface SplitTextProps {
  text: string;
  as?: ElementType;
  className?: string;
  /** Чекати, поки блок з'явиться на екрані. Без цього слова виїжджають одразу після завантаження. */
  onView?: boolean;
  /** Пауза перед першим словом, мс. */
  delay?: number;
}

/**
 * Показує текст по словах: кожне слово виїжджає знизу з-під маски. Весь текст лишається в DOM
 * звичайними словами, тож пошуковики й читалки з екрана бачать його як є. Саму анімацію описує
 * landing-fx.css, вона вимикається для тих, хто просить менше руху.
 */
export function SplitText({
  text,
  as: Tag = 'span',
  className,
  onView = false,
  delay = 0,
}: SplitTextProps) {
  const [ref, inView] = useInView<HTMLElement>({ threshold: 0.3 });
  let index = 0;

  // Без cn: він сприйняв би `text-h1` за колір і прибрав би його поруч із `text-foreground`.
  const style = delay ? ({ '--split-delay': `${delay}ms` } as CSSProperties) : undefined;
  const viewProps = onView ? { 'data-view': '', 'data-visible': inView } : {};

  return (
    <Tag
      ref={ref}
      className={className ? `split ${className}` : 'split'}
      style={style}
      {...viewProps}
    >
      {text.split('\n').map((line, lineIndex) => (
        <span key={lineIndex} className="contents">
          {lineIndex > 0 ? <br /> : null}
          {line
            .split(' ')
            .filter(Boolean)
            .map((word, wordIndex, words) => (
              <span key={wordIndex} className="contents">
                <span className="split-word">
                  <span style={{ '--i': index++ } as CSSProperties}>{word}</span>
                </span>
                {wordIndex < words.length - 1 ? ' ' : null}
              </span>
            ))}
        </span>
      ))}
    </Tag>
  );
}
