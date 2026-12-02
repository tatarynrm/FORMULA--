'use client';

import { Globe } from 'lucide-react';

import { format } from '@/lib/format';
import { t } from '@/locales';

/** Рекомендовані межі: довше Google обрізає. */
const TITLE_LIMIT = 60;
const DESCRIPTION_LIMIT = 160;

function Counter({ length, limit }: { length: number; limit: number }) {
  const over = length > limit;
  return (
    // Без cn: він сприйняв би text-body-xs за колір і прибрав би його.
    <span
      className={`text-body-xs font-medium ${over ? 'text-amber-600' : 'text-muted-foreground'}`}
    >
      {format(t.siteContent.seoPreview.counter, { length, limit })}
    </span>
  );
}

/** Так результат пошуку виглядає в Google: назва, адреса й опис, що йдуть за тим, що зараз набрано. */
export function SeoPreview({ title, description }: { title: string; description: string }) {
  const copy = t.siteContent.seoPreview;
  const host = typeof window === 'undefined' ? '' : window.location.host;

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-surface-raised border-input flex flex-col gap-1.5 rounded-2xl border p-5">
        <div className="flex items-center gap-2.5">
          <span className="bg-secondary text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-full">
            <Globe className="size-4" aria-hidden />
          </span>
          <span className="text-body-sm text-foreground truncate">{host || 'formula'}</span>
        </div>
        <p className="text-h3 text-accent-blue line-clamp-2 break-words">
          {title || copy.emptyTitle}
        </p>
        <p className="text-body-sm text-text-secondary line-clamp-3 break-words">
          {description || copy.emptyDescription}
        </p>
      </div>

      <dl className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-body-sm text-foreground">{copy.titleLabel}</dt>
          <dd>
            <Counter length={title.length} limit={TITLE_LIMIT} />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-body-sm text-foreground">{copy.descriptionLabel}</dt>
          <dd>
            <Counter length={description.length} limit={DESCRIPTION_LIMIT} />
          </dd>
        </div>
      </dl>
      <p className="text-body-xs text-muted-foreground">{copy.hint}</p>
    </div>
  );
}
