'use client';

import { SITE_SECTIONS, type SiteSectionKey } from '@formula/shared';
import { ExternalLink, Loader2, Monitor, RefreshCw, Smartphone } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

import { EDITOR_MESSAGE_SOURCE } from '../editor-protocol';

type Device = 'desktop' | 'phone';

const DESKTOP_WIDTH = 1280;
const PHONE_WIDTH = 390;
const LABELS = Object.fromEntries(SITE_SECTIONS.map((section) => [section.key, section.title]));

interface PreviewPaneProps {
  selected: SiteSectionKey;
  /** По блоку клікнули в самому сайті. */
  onSelect: (key: SiteSectionKey) => void;
  /** Збільшується після збереження: тоді сайт у рамці перезавантажується й показує нове. */
  reloadToken: number;
  /** Блок не видно на сторінці (дані для пошуковика), тож замість сайту показуємо підказку. */
  covered?: boolean;
  children?: React.ReactNode;
  className?: string;
}

/**
 * Жива сторінка сайту поруч із формою. Блок, який редагують, обведений рамкою й залишається яскравим,
 * решта трохи затемнена. Клік по будь-якому блоку на сторінці відкриває його в редакторі.
 */
export function PreviewPane({
  selected,
  onSelect,
  reloadToken,
  covered = false,
  children,
  className,
}: PreviewPaneProps) {
  const copy = t.siteContent.preview;
  const frameRef = useRef<HTMLIFrameElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef(selected);
  const [device, setDevice] = useState<Device>('desktop');
  const [stage, setStage] = useState({ width: 0, height: 0 });
  // Рамка перемонтується (key), коли треба оновити сайт; готовою вона вважається, коли сама це скаже.
  const [refreshes, setRefreshes] = useState(0);
  const [readyVersion, setReadyVersion] = useState(-1);
  const version = reloadToken + refreshes;
  const versionRef = useRef(version);
  const loading = readyVersion !== version;

  useEffect(() => {
    selectedRef.current = selected;
    versionRef.current = version;
  }, [selected, version]);

  const send = useCallback((message: Record<string, unknown>) => {
    frameRef.current?.contentWindow?.postMessage(
      { source: EDITOR_MESSAGE_SOURCE, ...message },
      window.location.origin,
    );
  }, []);

  // Сайт у рамці каже, коли готовий, і тоді дізнається назви блоків та що підсвічувати.
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      if (event.source !== frameRef.current?.contentWindow) return;
      const data = event.data as { source?: string; type?: string; section?: SiteSectionKey };
      if (data?.source !== EDITOR_MESSAGE_SOURCE) return;

      if (data.type === 'ready') {
        send({ type: 'init', labels: LABELS });
        send({ type: 'focus', section: selectedRef.current, scroll: true });
        setReadyVersion(versionRef.current);
      } else if (data.type === 'select' && data.section) {
        onSelect(data.section);
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onSelect, send]);

  useEffect(() => {
    send({ type: 'focus', section: selected, scroll: true });
  }, [selected, send]);

  // Розмір сцени потрібен, щоб вмістити сайт у вузьку колонку без горизонтального скролу.
  useEffect(() => {
    const element = stageRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setStage({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const frameWidth = device === 'desktop' ? DESKTOP_WIDTH : PHONE_WIDTH;
  const scale = stage.width > 0 ? Math.min(1, stage.width / frameWidth) : 1;
  // На телефоні рамка не вища за екран телефона, на комп'ютері займає всю сцену.
  const frameHeight =
    device === 'desktop' ? stage.height / scale : Math.min(780, stage.height / scale);

  return (
    <section
      aria-label={copy.title}
      className={cn(
        'bg-surface-raised border-input flex flex-col gap-3 rounded-3xl border p-4',
        className,
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-h3 text-foreground">{copy.title}</h2>
        <div className="flex items-center gap-1">
          <div
            role="group"
            aria-label={copy.device}
            className="bg-secondary flex gap-0.5 rounded-full p-1"
          >
            {(
              [
                ['desktop', Monitor, copy.desktop],
                ['phone', Smartphone, copy.phone],
              ] as const
            ).map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={device === id}
                title={label}
                onClick={() => setDevice(id)}
                className={cn(
                  'flex size-8 items-center justify-center rounded-full transition-colors',
                  device === id
                    ? 'bg-surface-raised text-primary shadow-sm'
                    : 'text-muted-foreground',
                )}
              >
                <Icon className="size-4" aria-hidden />
                <span className="sr-only">{label}</span>
              </button>
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            title={copy.refresh}
            aria-label={copy.refresh}
            onClick={() => setRefreshes((value) => value + 1)}
          >
            <RefreshCw />
          </Button>
          <Button asChild variant="ghost" size="icon-sm">
            <a href="/" target="_blank" rel="noopener" title={copy.open} aria-label={copy.open}>
              <ExternalLink />
            </a>
          </Button>
        </div>
      </header>

      {covered ? <div className="flex flex-col gap-4">{children}</div> : null}

      <div
        ref={stageRef}
        className={cn(
          'bg-secondary relative h-[calc(100vh-17rem)] min-h-96 overflow-hidden rounded-2xl',
          covered && 'hidden',
        )}
      >
        <div
          className={cn(
            'absolute top-0 origin-top-left',
            device === 'phone' && 'border-foreground/80 rounded-[2.25rem] border-8 shadow-xl',
          )}
          style={{
            width: frameWidth,
            height: frameHeight,
            transform: `scale(${scale})`,
            left: device === 'phone' ? Math.max(0, (stage.width - frameWidth * scale) / 2) : 0,
            top: device === 'phone' ? 12 : 0,
          }}
        >
          <iframe
            key={version}
            ref={frameRef}
            src="/?editor=1"
            title={copy.title}
            className={cn('size-full bg-white', device === 'phone' && 'rounded-[1.6rem]')}
          />
        </div>

        {loading ? (
          <div
            role="status"
            className="bg-secondary/80 text-muted-foreground absolute inset-0 flex flex-col items-center justify-center gap-2 backdrop-blur-sm"
          >
            <Loader2 className="size-6 animate-spin" aria-hidden />
            <span className="text-body-sm">{copy.loading}</span>
          </div>
        ) : null}
      </div>

      {covered ? null : <p className="text-body-xs text-muted-foreground">{copy.hint}</p>}
    </section>
  );
}
