'use client';

import { CircleAlert, CircleCheck, Film, Loader2, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { formatFileSize } from '@/lib/files';
import { format } from '@/lib/format';
import { t } from '@/locales';

import type { VideoUploadState } from '../hooks/use-video-upload';

interface VideoUploadPanelProps {
  state: VideoUploadState;
  onCancel: () => void;
  onDismiss: () => void;
}

/** Що відбувається з відео, яке шле адмін: підготовка, смуга прогресу, готово чи помилка. */
export function VideoUploadPanel({ state, onCancel, onDismiss }: VideoUploadPanelProps) {
  const copy = t.video.upload;

  if (state.phase === 'idle') return null;

  if (state.phase === 'error') {
    return (
      <div
        role="alert"
        className="bg-input-error-bg border-input-error-border text-input-error-text flex items-start gap-3 rounded-2xl border px-4 py-3"
      >
        <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
        <p className="text-body-sm min-w-0 flex-1">{state.message}</p>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onDismiss}
          aria-label={t.video.admin.close}
        >
          <X />
        </Button>
      </div>
    );
  }

  if (state.phase === 'done') {
    return (
      <div
        role="status"
        className="bg-success-soft border-success text-success flex items-start gap-3 rounded-2xl border px-4 py-3"
      >
        <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
        <p className="text-body-sm min-w-0 flex-1">{copy.done}</p>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onDismiss}
          aria-label={t.video.admin.close}
        >
          <X />
        </Button>
      </div>
    );
  }

  const uploading = state.phase === 'uploading';
  const percent = uploading ? state.percent : 0;

  return (
    <div className="bg-secondary border-input flex flex-col gap-3 rounded-2xl border p-4">
      <div className="flex items-center gap-3">
        <span className="bg-surface-raised text-primary flex size-10 shrink-0 items-center justify-center rounded-xl">
          {uploading ? (
            <Film className="size-5" aria-hidden />
          ) : (
            <Loader2 className="size-5 animate-spin" aria-hidden />
          )}
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="text-body-md text-foreground truncate font-semibold">{state.fileName}</p>
          <p className="text-body-sm text-muted-foreground">
            {uploading
              ? [
                  format(copy.progress, {
                    percent,
                    sent: formatFileSize(state.sentBytes),
                    total: formatFileSize(state.totalBytes),
                  }),
                  state.bytesPerSecond > 0
                    ? format(copy.speed, { speed: formatFileSize(state.bytesPerSecond) })
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : copy.preparing}
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          {copy.cancel}
        </Button>
      </div>

      <Progress
        value={percent}
        aria-label={format(copy.progress, {
          percent,
          sent: uploading ? formatFileSize(state.sentBytes) : '0',
          total: uploading ? formatFileSize(state.totalBytes) : '0',
        })}
      />
      <p className="text-body-xs text-muted-foreground">{copy.closeTab}</p>
    </div>
  );
}
