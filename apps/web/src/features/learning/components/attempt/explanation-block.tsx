import { RichTextContent } from '@/components/common/rich-text/rich-text-content';

interface ExplanationBlockProps {
  /** Літера варіанта, до якого належить пояснення. Без неї блок пояснює все питання. */
  letter?: string;
  title?: string;
  text: string;
  /** What a screen reader says first, for example "Пояснення до варіанта B". */
  srLabel?: string;
}

/** Рожева примітка з поясненням варіанта або всього питання (Figma "answer explanation"). */
export function ExplanationBlock({ letter, title, text, srLabel }: ExplanationBlockProps) {
  return (
    <div className="bg-primary/10 flex items-start gap-3 rounded-2xl p-4">
      {letter ? (
        <span
          aria-hidden
          className="bg-surface-raised text-muted-foreground text-body-sm flex size-8 shrink-0 items-center justify-center rounded-full font-semibold"
        >
          {letter}
        </span>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title ? <p className="text-body-sm text-foreground font-semibold">{title}</p> : null}
        <div className="text-body-md text-foreground break-words">
          {srLabel ? <span className="sr-only">{srLabel}. </span> : null}
          <RichTextContent html={text} />
        </div>
      </div>
    </div>
  );
}
