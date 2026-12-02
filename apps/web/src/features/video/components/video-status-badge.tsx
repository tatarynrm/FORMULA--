import type { MaterialVideo } from '@formula/shared';
import { CircleCheck, CircleAlert, Loader2, Upload } from 'lucide-react';

import { format } from '@/lib/format';
import { t } from '@/locales';

/** Стан відео в списку адмінки: завантажується, обробляється (з відсотками), готове, помилка. */
export function VideoStatusBadge({ video }: { video: MaterialVideo }) {
  const copy = t.video.statuses;

  const {
    label,
    icon: Icon,
    tone,
    spin,
  } = video.status === 'ready'
    ? {
        label: copy.ready,
        icon: CircleCheck,
        tone: 'border-success bg-success-soft text-success',
        spin: false,
      }
    : video.status === 'failed'
      ? {
          label: copy.failed,
          icon: CircleAlert,
          tone: 'border-destructive text-destructive',
          spin: false,
        }
      : video.status === 'processing'
        ? {
            label:
              video.progress && video.progress > 0
                ? format(copy.processingPercent, { percent: video.progress })
                : copy.processing,
            icon: Loader2,
            tone: 'border-primary text-primary',
            spin: true,
          }
        : { label: copy.uploading, icon: Upload, tone: 'border-primary text-primary', spin: false };

  return (
    // Звичайні класи: cn прийняв би text-body-xs за колір і викинув би його.
    <span
      className={`text-body-xs inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium whitespace-nowrap ${tone}`}
    >
      <Icon className={spin ? 'size-3.5 animate-spin' : 'size-3.5'} aria-hidden />
      {label}
    </span>
  );
}
