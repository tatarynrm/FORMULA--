'use client';

import { CircleAlert, Clock, Loader2 } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ApiClientError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

import { useVideoPlayback } from '../hooks/use-video';

interface StreamPlayerProps {
  /** id матеріалу з відео, право дивитись перевіряє api. */
  materialId: string;
  /** Назва плеєра для читалок з екрана. */
  title: string;
  className?: string;
}

const FRAME = 'bg-foreground aspect-video w-full rounded-2xl';

/**
 * Відеолекція з Bunny Stream. Адресу плеєра api підписує для цієї людини, вона діє кілька
 * годин. Сам плеєр (якість, швидкість, повний екран) належить Bunny.
 */
export function StreamPlayer({ materialId, title, className }: StreamPlayerProps) {
  const copy = t.video.player;
  const playback = useVideoPlayback(materialId);
  const [loaded, setLoaded] = useState(false);

  if (playback.isError) {
    const notReady = playback.error instanceof ApiClientError && playback.error.statusCode === 409;
    const Icon = notReady ? Clock : CircleAlert;
    return (
      <div
        role={notReady ? 'status' : 'alert'}
        className={cn(
          FRAME,
          'text-background flex flex-col items-center justify-center gap-3 p-6 text-center',
          className,
        )}
      >
        <Icon className="size-8 opacity-80" aria-hidden />
        <p className="text-body-md font-medium">{notReady ? copy.notReady : copy.error}</p>
        <Button type="button" variant="secondary" size="sm" onClick={() => void playback.refetch()}>
          {copy.retry}
        </Button>
      </div>
    );
  }

  return (
    <div className={cn('relative', FRAME, 'overflow-hidden', className)}>
      {!playback.data || !loaded ? (
        <div
          role="status"
          className="text-background absolute inset-0 flex flex-col items-center justify-center gap-3"
        >
          <Loader2 className="size-8 animate-spin opacity-80" aria-hidden />
          <p className="text-body-sm opacity-80">{copy.loading}</p>
        </div>
      ) : null}
      {playback.data ? (
        <iframe
          src={playback.data.embedUrl}
          title={title}
          loading="lazy"
          allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          onLoad={() => setLoaded(true)}
          className={cn(
            'absolute inset-0 size-full border-0 transition-opacity',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
        />
      ) : null}
    </div>
  );
}
