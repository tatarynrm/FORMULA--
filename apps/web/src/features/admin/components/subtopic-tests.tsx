'use client';

import type { AdminTest, TestKind } from '@formula/shared';
import { ArrowLeftRight } from 'lucide-react';
import { useState } from 'react';

import { LogoLoader } from '@/components/common/logo-loader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { format } from '@/lib/format';
import { t } from '@/locales';

import { useAdminTest, useAdminTests, useTestMutations } from '../hooks/use-admin-tests';
import { useTestEditor } from '../hooks/use-test-editor';
import { describeApiError } from '../utils/api-error';
import { ConfirmDialog } from './confirm-dialog';
import { ErrorNotice } from './error-notice';
import { QuestionBuilder } from './question-builder/question-builder';
import { ValidationHints } from './question-builder/validation-hints';
import { SectionCard } from './section-card';
import { StatusBadge } from './status-badge';
import { TestActionBar } from './test-action-bar';
import { TestKindBadge } from './test-kind-badge';
import { TestKindPicker } from './test-kind-picker';
import { TimeLimitFields } from './time-limit-fields';
import { FreeSubtopicSwitch } from './free-subtopic-switch';

const otherKind = (kind: TestKind): TestKind => (kind === 'choice' ? 'situational' : 'choice');

/** "Тестування" without a test yet: the admin picks the kind, and the test is created as a draft. */
function SubtopicTestChooser({ subtopicId }: { subtopicId: string }) {
  const copy = t.adminContent.subtopicEditor.testing;
  const { create } = useTestMutations();
  const [kind, setKind] = useState<TestKind>('choice');
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function createTest() {
    setError(null);
    try {
      await create.mutateAsync({
        kind,
        collection: 'subtopic',
        subtopicId,
        title: title.trim() || copy.kinds[kind].title,
      });
    } catch (caught) {
      setError(describeApiError(caught, copy.createError));
    }
  }

  return (
    <SectionCard title={copy.title} description={copy.chooseHint}>
      <label className="text-body-sm text-text-secondary block" htmlFor={`new-test-${subtopicId}`}>
        Назва тесту
      </label>
      <Input
        id={`new-test-${subtopicId}`}
        value={title}
        maxLength={120}
        placeholder="Наприклад: КРОК або кафедральний тест"
        onChange={(event) => setTitle(event.target.value)}
      />
      <TestKindPicker value={kind} onChange={setKind} />
      <ErrorNotice message={error} />
      <div>
        <Button type="button" disabled={create.isPending} onClick={() => void createTest()}>
          {create.isPending ? copy.creating : copy.create}
        </Button>
      </div>
    </SectionCard>
  );
}

/**
 * Тест підтеми, що редагується на місці: необов'язковий загальний час, питання (додати, редагувати,
 * переставляти, видаляти) і публікація. Тип можна ще змінити, поки немає питань.
 */
function SubtopicTestEditor({ test }: { test: AdminTest }) {
  const copy = t.adminContent.subtopicEditor.testing;
  const editor = useTestEditor({ initial: test, scope: 'subtopic' });
  const { update } = useTestMutations();
  const [confirmKind, setConfirmKind] = useState(false);
  const [kindError, setKindError] = useState<string | null>(null);
  const nextKind = otherKind(test.kind);
  // Чернетка теж рахується: набрані, але не збережені питання теж цього типу.
  const kindLocked = editor.questions.length > 0;

  async function changeKind() {
    setKindError(null);
    try {
      // Редактор монтується заново для нового типу (див. key у `SubtopicTests`).
      await update.mutateAsync({
        id: test.id,
        patch: { kind: nextKind, title: copy.kinds[nextKind].title },
      });
    } catch (caught) {
      setKindError(describeApiError(caught, copy.changeKindError));
    }
  }

  return (
    <SectionCard
      title={copy.title}
      description={copy.kinds[test.kind].description}
      actions={
        <>
          <TestKindBadge kind={test.kind} />
          <StatusBadge status={editor.status} />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={kindLocked || editor.busy || update.isPending}
            aria-describedby={kindLocked ? `${editor.anchor}-kind-locked` : undefined}
            onClick={() => setConfirmKind(true)}
          >
            <ArrowLeftRight />
            {copy.changeKind}
          </Button>
        </>
      }
    >
      {kindLocked ? (
        <p id={`${editor.anchor}-kind-locked`} className="text-body-sm text-muted-foreground">
          {copy.changeKindLocked}
        </p>
      ) : null}
      <ErrorNotice message={kindError} />

      {/* Поки виконується запит, усе заблоковано, тож збережена копія завжди збігається з тим, що на екрані. */}
      <fieldset disabled={editor.busy || update.isPending} className="contents">
        <div id={`${editor.anchor}-settings`} tabIndex={-1} className="scroll-mt-6 outline-none">
          <label
            className="text-body-sm text-text-secondary mb-2 block"
            htmlFor={`${editor.anchor}-title`}
          >
            Назва тесту
          </label>
          <Input
            id={`${editor.anchor}-title`}
            value={editor.settings.title}
            maxLength={120}
            onChange={(event) => editor.changeSettings({ title: event.target.value })}
          />
          <FreeSubtopicSwitch
            checked={editor.settings.isFree}
            label="Безкоштовний тест"
            hint="Цей тест можна проходити без оплати інших матеріалів теми."
            onCheckedChange={(isFree) => editor.changeSettings({ isFree })}
          />
          <TimeLimitFields
            settings={editor.settings}
            onChange={editor.changeSettings}
            problem={editor.problems.find((problem) => problem.id === 'time-limit')}
          />
        </div>

        <ValidationHints
          problems={editor.problems}
          emphasize={editor.emphasizeProblems}
          onGoTo={editor.goTo}
        />

        <div id={`${editor.anchor}-questions`} tabIndex={-1} className="scroll-mt-6 outline-none">
          <QuestionBuilder
            kind={test.kind}
            questions={editor.questions}
            invalidKeys={editor.invalidKeys}
            dispatch={editor.dispatch}
          />
        </div>
      </fieldset>

      <TestActionBar editor={editor} follow="when-pending" />

      <ConfirmDialog
        open={confirmKind}
        onOpenChange={setConfirmKind}
        title={copy.changeKindTitle}
        description={[
          format(copy.changeKindDescription, { kind: t.adminContent.tests.kinds[nextKind] }),
          editor.dirty ? copy.changeKindUnsaved : '',
        ]
          .filter(Boolean)
          .join(' ')}
        confirmLabel={copy.changeKindConfirm}
        onConfirm={() => void changeKind()}
      />
    </SectionCard>
  );
}

/** Завантажує збережений тест із питаннями й передає редактору. */
function SubtopicTestLoader({ id }: { id: string }) {
  const copy = t.adminContent.subtopicEditor.testing;
  const full = useAdminTest(id);

  if (full.isError) {
    return (
      <SectionCard title={copy.title}>
        <p role="alert" className="text-body-sm text-input-error-text">
          {copy.loadError}
        </p>
      </SectionCard>
    );
  }
  if (full.isPending) {
    return (
      <SectionCard title={copy.title}>
        <LogoLoader size="md" className="py-8" />
      </SectionCard>
    );
  }

  // Редактор копіює тест один раз; зміна типу (питання виглядають інакше) монтує його заново.
  return <SubtopicTestEditor key={`${full.data.id}:${full.data.kind}`} test={full.data} />;
}

/**
 * Тести підтеми: можна створити кілька тестів кожного типу й редагувати їх на цій сторінці.
 */
export function SubtopicTests({ subtopicId }: { subtopicId: string }) {
  const copy = t.adminContent.subtopicEditor.testing;
  const { data: tests, isPending, isError } = useAdminTests('subtopic', subtopicId);

  if (isError) {
    return (
      <SectionCard title={copy.title}>
        <p role="alert" className="text-body-sm text-input-error-text">
          {copy.listError}
        </p>
      </SectionCard>
    );
  }
  if (isPending) {
    return (
      <SectionCard title={copy.title}>
        <LogoLoader size="md" className="py-8" />
      </SectionCard>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {tests.map((test) => (
        <SubtopicTestLoader key={test.id} id={test.id} />
      ))}
      <SubtopicTestChooser subtopicId={subtopicId} />
    </div>
  );
}
