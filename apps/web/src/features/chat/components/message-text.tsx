import { Fragment, useMemo } from 'react';

import { splitLinks } from '../utils/linkify';

/**
 * Тіло повідомлення: рендериться як текст (ніколи як html), веб-адреси стають посиланнями,
 * що відкриваються в новій вкладці. Переноси рядків зберігаються; довгі слова й адреси переносяться.
 */
export function MessageText({ text }: { text: string }) {
  const parts = useMemo(() => splitLinks(text), [text]);

  return (
    <p className="text-body-md wrap-anywhere whitespace-pre-wrap">
      {parts.map((part, index) =>
        part.kind === 'link' ? (
          <a
            key={index}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-current/50 underline-offset-2 hover:decoration-current"
          >
            {part.value}
          </a>
        ) : (
          <Fragment key={index}>{part.value}</Fragment>
        ),
      )}
    </p>
  );
}
