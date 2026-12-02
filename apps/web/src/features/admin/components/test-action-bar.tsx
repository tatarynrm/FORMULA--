'use client';

import { Eye, EyeOff } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

import type { TestEditorController } from '../hooks/use-test-editor';
import { UnsavedBadge } from './unsaved-badge';

interface TestActionBarProps {
  editor: TestEditorController;
  /**
   * `always`: панель іде за прокруткою (редактор сторінки, де вона плаває над усією сторінкою).
   * `when-pending`: іде лише поки є що зберігати чи повідомлення для читання, а
   * решту часу стоїть у кінці своєї секції. Секція на довгій сторінці не повинна плавати над
   * заголовком наступної секції лише тому, що той заголовок ще не прокручено у видиму область.
   */
  follow?: 'always' | 'when-pending';
}

/**
 * Панель під редактором: результат останньої дії, індикатор «не збережено», publish /
 * unpublish і збереження. Вона поруч із кнопками, тож збій видно, де б адмін не був у
 * довгому списку питань.
 */
export function TestActionBar({ editor, follow = 'always' }: TestActionBarProps) {
  const copy = t.adminContent.testEditor.actions;
  const { notice, dirty, published, working, busy } = editor;
  const sticky = follow === 'always' || dirty || notice !== null;

  return (
    <div
      className={cn(
        'bg-surface-raised border-input flex flex-col gap-3 rounded-2xl border p-3 md:px-5',
        sticky && 'sticky bottom-4 z-10 shadow-lg',
      )}
    >
      {notice ? (
        <p
          role={notice.kind === 'error' ? 'alert' : 'status'}
          className={cn(
            'text-body-sm rounded-xl px-3 py-2',
            notice.kind === 'error'
              ? 'bg-input-error-bg text-input-error-text'
              : 'bg-success-soft text-success',
          )}
        >
          {notice.text}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-h-6">
          {dirty ? (
            <UnsavedBadge />
          ) : (
            <p className="text-body-sm text-muted-foreground">{t.adminContent.unsaved.clean}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {published ? (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => void editor.unpublish()}
            >
              <EyeOff />
              {copy.unpublish}
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => void editor.publish()}
            >
              <Eye />
              {working === 'publish' ? copy.publishing : copy.publish}
            </Button>
          )}
          <Button type="button" disabled={!dirty || busy} onClick={() => void editor.save()}>
            {working === 'save' ? copy.saving : copy.save}
          </Button>
        </div>
      </div>
    </div>
  );
}
