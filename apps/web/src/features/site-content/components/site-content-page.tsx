'use client';

import type { SiteSectionKey } from '@formula/shared';
import { ExternalLink } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';

import { SegmentedControl } from '@/components/common/segmented-control';
import { LogoLoader } from '@/components/common/logo-loader';
import { Button } from '@/components/ui/button';
import { AdminPageHeader } from '@/features/admin/components/admin-page-header';
import { ErrorNotice } from '@/features/admin/components/error-notice';
import { formatDateTime } from '@/features/admin/utils/format-date';
import { cn } from '@/lib/utils';
import { format } from '@/lib/format';
import { t } from '@/locales';

import { PAGE_ORDER } from '../editor-protocol';
import { useAdminSiteContent } from '../hooks/use-admin-site-content';
import { type BlockState, PageStrip } from './page-strip';
import { PreviewPane } from './preview-pane';
import { SectionEditor } from './section-editor';
import { SeoPreview } from './seo-preview';

type Tab = 'edit' | 'preview';

const SECTIONS = PAGE_ORDER.map((item) => item.key);

/**
 * `/admin/site`: редактор текстів публічного сайту. Зверху карта сторінки з мініатюрами блоків,
 * ліворуч форма вибраного блоку, праворуч жива сторінка, де цей блок обведено рамкою.
 */
export function SiteContentPage() {
  const copy = t.siteContent;
  const content = useAdminSiteContent();
  const [selected, setSelected] = useState<SiteSectionKey>('hero');
  const [tab, setTab] = useState<Tab>('edit');
  const [dirty, setDirty] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [draft, setDraft] = useState<Record<string, unknown> | null>(null);
  const dirtyRef = useRef(false);
  const selectedRef = useRef<SiteSectionKey>('hero');

  const onDirtyChange = useCallback((value: boolean) => {
    dirtyRef.current = value;
    setDirty(value);
  }, []);

  // Стабільна функція: її отримує і карта сторінки, і сайт у рамці.
  const select = useCallback(
    (key: SiteSectionKey) => {
      if (key === selectedRef.current) return;
      if (dirtyRef.current && !window.confirm(copy.switchConfirm)) return;
      dirtyRef.current = false;
      setDirty(false);
      selectedRef.current = key;
      setSelected(key);
    },
    [copy.switchConfirm],
  );

  const saved = content.data;
  const stateOf = (key: SiteSectionKey): BlockState =>
    key === selected && dirty ? 'unsaved' : saved?.[key] ? 'changed' : 'default';

  const changedCount = SECTIONS.filter((key) => saved?.[key]).length;
  const lastChange = SECTIONS.map((key) => saved?.[key]?.updatedAt)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1);

  const index = PAGE_ORDER.findIndex((item) => item.key === selected);
  const onPage = PAGE_ORDER[index]?.onPage ?? true;
  const position = onPage
    ? {
        index: PAGE_ORDER.slice(0, index + 1).filter((item) => item.onPage).length,
        total: PAGE_ORDER.filter((item) => item.onPage).length,
      }
    : null;

  return (
    <div className="flex flex-col gap-5">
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
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <p className="text-body-sm text-text-secondary max-w-3xl">{copy.intro}</p>
        {saved ? (
          <p className="text-body-sm text-muted-foreground">
            {format(copy.summary, { changed: changedCount, total: SECTIONS.length })}
            {lastChange
              ? ` · ${format(copy.lastChange, { date: formatDateTime(lastChange) })}`
              : ''}
          </p>
        ) : null}
      </div>

      {content.isPending ? <LogoLoader size="lg" fill /> : null}

      {content.isError ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorNotice message={copy.loadError} />
          <Button type="button" variant="secondary" onClick={() => void content.refetch()}>
            {copy.retry}
          </Button>
        </div>
      ) : null}

      {saved ? (
        <>
          <PageStrip selected={selected} stateOf={stateOf} onSelect={select} />

          <SegmentedControl
            className="xl:hidden"
            label={copy.tabsLabel}
            value={tab}
            onValueChange={setTab}
            items={[
              { id: 'edit', label: copy.tabs.edit },
              { id: 'preview', label: copy.tabs.preview },
            ]}
          />

          <div className="grid items-start gap-6 xl:grid-cols-[26rem_minmax(0,1fr)]">
            <div className={cn(tab === 'edit' ? 'block' : 'hidden xl:block')}>
              {/* Ключ дає кожному блоку власну чернетку. */}
              <SectionEditor
                key={selected}
                sectionKey={selected}
                saved={saved[selected]}
                position={position}
                onDirtyChange={onDirtyChange}
                onDraftChange={setDraft}
                onSaved={() => setReloadToken((value) => value + 1)}
                onLocate={() => setTab('preview')}
              />
            </div>

            <div
              className={cn('xl:sticky xl:top-6', tab === 'preview' ? 'block' : 'hidden xl:block')}
            >
              <PreviewPane
                selected={selected}
                onSelect={select}
                reloadToken={reloadToken}
                covered={!onPage}
              >
                <SeoPreview
                  title={typeof draft?.title === 'string' ? draft.title : ''}
                  description={typeof draft?.description === 'string' ? draft.description : ''}
                />
              </PreviewPane>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
