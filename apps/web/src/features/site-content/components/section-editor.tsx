'use client';

import {
  type AdminSiteSection,
  SITE_SECTIONS,
  type SiteSection,
  type SiteSectionKey,
  mergeSiteContent,
  validateSiteSection,
} from '@formula/shared';
import { Crosshair } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/features/admin/components/confirm-dialog';
import { ErrorNotice } from '@/features/admin/components/error-notice';
import { SectionCard } from '@/features/admin/components/section-card';
import { useUnsavedChangesWarning } from '@/features/admin/hooks/use-unsaved-changes-warning';
import { describeApiError } from '@/features/admin/utils/api-error';
import { formatDateTime } from '@/features/admin/utils/format-date';
import { format } from '@/lib/format';
import { t } from '@/locales';

import { defaultSiteContent } from '../defaults';
import { useSiteContentMutations } from '../hooks/use-admin-site-content';
import { FieldsEditor } from './field-editors';
import { StateDot } from './page-strip';
import { SectionWireframe } from './section-wireframe';

type Values = Record<string, unknown>;

/** Що сайт показує для цього розділу зараз. */
function currentValues(section: SiteSection, saved: AdminSiteSection | undefined): Values {
  const content = mergeSiteContent(defaultSiteContent, { [section.key]: saved?.data });
  return content[section.key] as unknown as Values;
}

function describeState(saved: AdminSiteSection | undefined): string {
  const copy = t.siteContent;
  if (!saved) return copy.defaultState;
  const date = formatDateTime(saved.updatedAt);
  return saved.updatedByName
    ? format(copy.changedBy, { date, name: saved.updatedByName })
    : format(copy.changedState, { date });
}

/** Форма одного блоку з власною чернеткою: на сайті нічого не змінюється, доки не натиснуто "зберегти". */
export function SectionEditor({
  sectionKey,
  saved,
  position,
  onDirtyChange,
  onDraftChange,
  onSaved,
  onLocate,
}: {
  sectionKey: SiteSectionKey;
  saved: AdminSiteSection | undefined;
  /** Номер блоку на сторінці; null, коли блок на сторінці не видно (дані для пошуковика). */
  position: { index: number; total: number } | null;
  onDirtyChange: (dirty: boolean) => void;
  /** Те, що зараз набрано, щоб поруч показати, як це виглядатиме. */
  onDraftChange: (draft: Values) => void;
  onSaved: () => void;
  /** Показати цей блок на сайті (на вузьких екранах це перемикає на вкладку перегляду). */
  onLocate: () => void;
}) {
  const copy = t.siteContent;
  const section = SITE_SECTIONS.find((item) => item.key === sectionKey) as SiteSection;
  const { save, reset } = useSiteContentMutations();
  const [baseline, setBaseline] = useState(() => currentValues(section, saved));
  const [draft, setDraft] = useState(baseline);
  // Помилки з'являються після першої спроби зберегти, а далі йдуть за набором.
  const [checked, setChecked] = useState(false);
  const [message, setMessage] = useState<{ kind: 'done' | 'error'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);
  const validation = checked ? validateSiteSection(section, draft) : null;
  const errors = new Map(
    validation && !validation.ok
      ? validation.errors.map((error) => [error.path, error.message] as const)
      : [],
  );
  const busy = save.isPending || reset.isPending;

  useUnsavedChangesWarning(dirty);
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    onDraftChange(draft);
  }, [draft, onDraftChange]);

  function replaceDraft(next: Values) {
    setBaseline(next);
    setDraft(next);
    setChecked(false);
  }

  function submit() {
    setMessage(null);
    const result = validateSiteSection(section, draft);
    if (!result.ok) {
      setChecked(true);
      setMessage({ kind: 'error', text: copy.fixErrors });
      // Після того як React позначив поля.
      requestAnimationFrame(() => {
        const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
        first?.focus();
        first?.scrollIntoView({ block: 'center' });
      });
      return;
    }
    save.mutate(
      { section: section.key, data: result.value },
      {
        onSuccess: (published) => {
          replaceDraft(result.value);
          setMessage({ kind: 'done', text: published ? copy.saved : copy.savedLater });
          onSaved();
        },
        onError: (error) =>
          setMessage({ kind: 'error', text: describeApiError(error, copy.saveError) }),
      },
    );
  }

  function resetSection() {
    setMessage(null);
    reset.mutate(section.key, {
      onSuccess: () => {
        replaceDraft(currentValues(section, undefined));
        setMessage({ kind: 'done', text: copy.resetDone });
        onSaved();
      },
      onError: (error) =>
        setMessage({ kind: 'error', text: describeApiError(error, copy.resetError) }),
    });
  }

  return (
    <SectionCard
      title={section.title}
      description={section.description}
      actions={
        position ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onLocate}
            className="xl:hidden"
          >
            <Crosshair />
            {copy.locate}
          </Button>
        ) : null
      }
    >
      <div className="flex items-center gap-3">
        <span className="bg-secondary text-primary h-10 w-16 shrink-0 overflow-hidden rounded-lg">
          <SectionWireframe sectionKey={section.key} />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-body-sm text-foreground flex items-center gap-2 font-medium">
            <StateDot state={dirty ? 'unsaved' : saved ? 'changed' : 'default'} />
            {dirty ? copy.states.unsaved : saved ? copy.states.changed : copy.states.default}
          </p>
          <p className="text-body-xs text-muted-foreground">
            {position
              ? format(copy.blockPosition, { n: position.index, total: position.total })
              : copy.notOnPage}
          </p>
        </div>
      </div>
      <p className="text-body-xs text-muted-foreground">{describeState(saved)}</p>

      <form
        ref={formRef}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <FieldsEditor
          fields={section.fields}
          value={draft}
          errors={errors}
          onChange={(next) => {
            setDraft(next);
            if (message?.kind === 'done') setMessage(null);
          }}
        />

        {/* Тримається внизу вікна, щоб довгий список не ховав кнопку збереження. */}
        <div className="bg-surface-raised border-border sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t px-4 py-3 md:-mx-6 md:px-6">
          {message?.kind === 'error' ? <ErrorNotice message={message.text} /> : null}
          {message?.kind === 'done' ? (
            <p role="status" className="text-body-sm text-success font-semibold">
              {message.text}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={!dirty || busy}>
              {save.isPending ? copy.saving : copy.save}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!dirty || busy}
              onClick={() => {
                replaceDraft(baseline);
                setMessage(null);
              }}
            >
              {copy.discard}
            </Button>
            {dirty ? (
              <span className="text-body-sm text-muted-foreground">{copy.unsaved}</span>
            ) : null}
            {saved ? (
              <Button
                type="button"
                variant="ghost"
                className="ml-auto"
                disabled={busy}
                onClick={() => setConfirmReset(true)}
              >
                {copy.reset}
              </Button>
            ) : null}
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={copy.resetTitle}
        description={copy.resetDescription}
        confirmLabel={copy.resetConfirm}
        onConfirm={resetSection}
      />
    </SectionCard>
  );
}
