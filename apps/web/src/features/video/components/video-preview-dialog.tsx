'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { t } from '@/locales';

import { StreamPlayer } from './stream-player';

interface VideoPreviewDialogProps {
  materialId: string;
  title: string;
  onClose: () => void;
}

/** Показує відео адміну так, як його бачить студент. Монтувати лише поки воно відкрите. */
export function VideoPreviewDialog({ materialId, title, onClose }: VideoPreviewDialogProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="pr-8 break-words">{title}</DialogTitle>
          <DialogDescription className="sr-only">{t.video.admin.previewTitle}</DialogDescription>
        </DialogHeader>
        <StreamPlayer materialId={materialId} title={title} />
      </DialogContent>
    </Dialog>
  );
}
