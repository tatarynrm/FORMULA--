'use client';

import { SITE_SECTIONS, type SiteSectionKey } from '@formula/shared';
import { ExternalLink } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';

import { LogoLoader } from '@/components/common/logo-loader';
import { Button } from '@/components/ui/button';
import { AdminPageHeader } from '@/features/admin/components/admin-page-header';
import { ErrorNotice } from '@/features/admin/components/error-notice';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

import { useAdminSiteContent } from '../hooks/use-admin-site-content';
import { SectionEditor } from './section-editor';

/** `/admin/site`: вибрати розділ публічного сайту й відредагувати його тексти. */
export function SiteContentPage() {
  const copy = t.siteContent;
  const content = useAdminSiteContent();
  const [selected, setSelected] = useState<SiteSectionKey>('hero');
  const dirtyRef = useRef(false);
  const onDirtyChange = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty;
  }, []);

  const section = SITE_SECTIONS.find((item) => item.key === selected) ?? SITE_SECTIONS[0];

  function select(key: SiteSectionKey) {
    if (key === selected) return;
    if (dirtyRef.current && !window.confirm(copy.switchConfirm)) return;
    dirtyRef.current = false;
    setSelected(key);
  }

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title={copy.title}
        actions={
          <Button asChild variant="secondary">
            <a href="/" target="_blank" rel="noopener">
              <ExternalLink />
              {copy.openSite}
            </a>
          </Button>
        }
      />
      <p className="text-body-sm text-text-secondary max-w-3xl">{copy.intro}</p>

      {content.isPending ? <LogoLoader size="lg" fill /> : null}

      {content.isError ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorNotice message={copy.loadError} />
          <Button type="button" variant="secondary" onClick={() => void content.refetch()}>
            {copy.retry}
          </Button>
        </div>
      ) : null}

      {content.data && section ? (
        <div className="grid items-start gap-6 xl:grid-cols-[15rem_minmax(0,1fr)]">
          <nav aria-label={copy.sectionsLabel} className="xl:sticky xl:top-6">
            <ul className="flex flex-wrap gap-2 xl:flex-col xl:flex-nowrap">
              {SITE_SECTIONS.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => select(item.key)}
                    aria-current={item.key === selected ? 'true' : undefined}
                    className={cn(
                      'text-body-sm focus-visible:ring-ring flex w-full items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-left font-medium transition-colors outline-none focus-visible:ring-[3px]',
                      item.key === selected
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-card text-foreground hover:bg-accent',
                    )}
                  >
                    {item.title}
                    {content.data[item.key] ? (
                      <span className="text-body-xs shrink-0 opacity-70">{copy.changedBadge}</span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Ключ дає кожному розділу власну чернетку. */}
          <SectionEditor
            key={section.key}
            section={section}
            saved={content.data[section.key]}
            onDirtyChange={onDirtyChange}
          />
        </div>
      ) : null}
    </div>
  );
}
