'use client';

import type { StudentTestSummary } from '@formula/shared';
import { Bookmark } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { studyApi } from '@/features/study/api/study-api';
import { SaveDialog } from '@/features/study/components/save-dialog';
import { useSavedMutation } from '@/features/study/hooks/use-study';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

import { useToggleFavorite } from '../../hooks/use-tests';

interface FavoriteButtonProps {
  test: Pick<StudentTestSummary, 'id' | 'title' | 'isFavorite'>;
  className?: string;
}

/**
 * Bookmark that saves a test to "Збережені" (asking for a folder) and back. Removing shows at once.
 */
export function FavoriteButton({ test, className }: FavoriteButtonProps) {
  const toggle = useToggleFavorite();
  const change = useSavedMutation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const copy = t.learning.tests.favorite;

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-pressed={test.isFavorite}
        aria-label={`${copy.add}: ${test.title}`}
        title={test.isFavorite ? copy.remove : copy.add}
        disabled={toggle.isPending || change.isPending}
        onClick={() => {
          if (test.isFavorite) toggle.mutate({ testId: test.id, favorite: false });
          else setDialogOpen(true);
        }}
        className={cn('text-text-secondary shrink-0', className)}
      >
        <Bookmark className={cn(test.isFavorite && 'fill-primary text-primary')} aria-hidden />
      </Button>
      <SaveDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSave={async (folder) => {
          await change.mutateAsync(() => studyApi.saveTest(test.id, folder));
          // Відкрита картка цього тесту теж показує заповнену закладку.
          toggle.mutate({ testId: test.id, favorite: true });
        }}
      />
    </>
  );
}
