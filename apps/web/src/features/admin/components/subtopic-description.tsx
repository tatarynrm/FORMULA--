'use client';

import type { AdminSubtopic } from '@formula/shared';
import { useRef, useState } from 'react';

import { RichTextEditor } from '@/components/common/rich-text/rich-text-editor';
import { Button } from '@/components/ui/button';
import { t } from '@/locales';

import { useSubtopicMutations } from '../hooks/use-subtopic';
import { useUnsavedChangesWarning } from '../hooks/use-unsaved-changes-warning';
import { describeApiError } from '../utils/api-error';
import { normalizeHtml } from '../utils/normalize-html';
import { ErrorNotice } from './error-notice';
import { SectionCard } from './section-card';
import { UnsavedBadge } from './unsaved-badge';

/**
 * Rich text опис підтеми (те, що студенти читають на її сторінці). Текст зберігається
 * явною кнопкою; api санітизує html, а редактор потім показує те, що збережено.
 */
export function SubtopicDescription({ subtopic }: { subtopic: AdminSubtopic }) {
  const copy = t.adminContent.subtopicEditor.description;
  const { update } = useSubtopicMutations(subtopic.id);
  const [html, setHtml] = useState(subtopic.descriptionHtml);
  // Те, що збережено, щоб знати, чи є що зберігати.
  const [savedHtml, setSavedHtml] = useState(subtopic.descriptionHtml);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  // Чи вже щось робив адмін у редакторі (друкував, вставляв, користувався панеллю).
  const touched = useRef(false);
  const markTouched = () => {
    touched.current = true;
  };

  // Редактор і api пишуть той самий html трохи по-різному (`<br>` і `<br />`), тож
  // обидва порівнюються в канонічному вигляді.
  const dirty = normalizeHtml(html) !== normalizeHtml(savedHtml);
  useUnsavedChangesWarning(dirty);

  async function save() {
    setError(null);
    setJustSaved(false);
    try {
      const stored = await update.mutateAsync({ descriptionHtml: html });
      setHtml(stored.descriptionHtml);
      setSavedHtml(stored.descriptionHtml);
      setJustSaved(true);
    } catch (caught) {
      setError(describeApiError(caught, copy.error));
    }
  }

  return (
    <SectionCard title={copy.title} description={copy.hint}>
      {/* Capture-обробники лише відмічають, що адмін почав редагувати; нічого не змінюють. */}
      <div
        onKeyDownCapture={markTouched}
        onPasteCapture={markTouched}
        onCutCapture={markTouched}
        onDropCapture={markTouched}
        onPointerDownCapture={markTouched}
      >
        <RichTextEditor
          value={html}
          onChange={(next) => {
            setHtml(next);
            if (!touched.current) {
              // Одразу після відкриття редактор повідомляє власну причесану копію збереженого тексту.
              // Нічого ще не набирали, тож це не редагування і зберігати нічого.
              setSavedHtml(next);
              return;
            }
            // Пізніше він повідомляє й про оновлення, що нічого не змінюють (наприклад, поки заблокований).
            if (normalizeHtml(next) !== normalizeHtml(savedHtml)) setJustSaved(false);
          }}
          label={copy.editorLabel}
          disabled={update.isPending}
        />
      </div>

      <ErrorNotice message={error} />

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={() => void save()} disabled={!dirty || update.isPending}>
          {update.isPending ? t.adminContent.common.saving : copy.save}
        </Button>
        {dirty ? <UnsavedBadge /> : null}
        {justSaved && !dirty ? (
          <p role="status" className="text-body-sm text-success">
            {copy.saved}
          </p>
        ) : null}
      </div>
    </SectionCard>
  );
}
