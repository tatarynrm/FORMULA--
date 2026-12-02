'use client';

import type { SavedQuestionItem, SavedTopicItem } from '@formula/shared';
import { useState } from 'react';

import { EmptyState } from '@/components/common/empty-state';
import { LinkButton } from '@/components/common/link-button';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ExplanationBlock } from '@/features/learning/components/attempt/explanation-block';
import { OptionRow } from '@/features/learning/components/attempt/option-item';
import { ProtectedImage } from '@/features/learning/components/protected-image';
import { useStartTest } from '@/features/learning/components/start/start-test-provider';
import { LEARNING_ROUTES } from '@/features/learning/utils/paths';
import { format, pluralizeUk } from '@/lib/format';
import { t } from '@/locales';

import { studyApi } from '../api/study-api';
import { useSavedMutation, useSavedQuestion } from '../hooks/use-study';

const CARD = 'bg-surface-raised border-input flex flex-col gap-3 rounded-3xl border p-5 md:p-6';

/** Варіанти відповіді відкритого питання; правильна лише тоді, коли api це дозволяє. */
function QuestionDetail({ questionId }: { questionId: string }) {
  const copy = t.learning.study.questions;
  const detail = useSavedQuestion(questionId, true);

  if (detail.isPending) return <Skeleton className="h-32 w-full rounded-2xl" />;
  if (detail.isError) {
    return (
      <p role="alert" className="text-body-sm text-input-error-text">
        {copy.loadError}
      </p>
    );
  }

  const { answer, options, imageFileId, body } = detail.data;
  const letters = options
    .filter((option) => answer?.correctOptionIds.includes(option.id))
    .map((option) => option.letter)
    .join(', ');

  return (
    <div className="flex flex-col gap-3">
      {imageFileId ? (
        <ProtectedImage
          fileId={imageFileId}
          alt={body}
          className="border-border max-h-96 rounded-2xl border"
        />
      ) : null}
      <ul className="flex flex-col gap-2">
        {options.map((option) => (
          <li key={option.id}>
            <OptionRow
              letter={option.letter}
              body={option.body}
              imageFileId={option.imageFileId}
              state={answer?.correctOptionIds.includes(option.id) ? 'correct' : 'default'}
            />
          </li>
        ))}
      </ul>
      {answer ? (
        <>
          <p className="text-body-md text-success font-semibold">
            {format(copy.correct, { letters })}
          </p>
          {options.map((option) =>
            answer.optionExplanations[option.id] ? (
              <ExplanationBlock
                key={option.id}
                letter={option.letter}
                text={answer.optionExplanations[option.id] as string}
              />
            ) : null,
          )}
          {answer.explanation ? (
            <ExplanationBlock
              title={t.learning.attempt.feedback.explanation}
              text={answer.explanation}
            />
          ) : null}
        </>
      ) : (
        <p className="bg-secondary text-body-sm text-text-secondary rounded-2xl p-3">
          {copy.answerLocked}
        </p>
      )}
    </div>
  );
}

function QuestionCard({ item }: { item: SavedQuestionItem }) {
  const copy = t.learning.study.questions;
  const startTest = useStartTest();
  const change = useSavedMutation();
  const [open, setOpen] = useState(false);

  return (
    <article className={CARD}>
      <p className="text-body-xs text-muted-foreground">
        {format(copy.fromTest, { title: item.testTitle, n: item.position })}
      </p>
      <h3 className="text-body-lg text-foreground font-semibold break-words whitespace-pre-wrap">
        {item.body}
      </h3>
      {open ? <QuestionDetail questionId={item.questionId} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          {open ? copy.hide : copy.show}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => startTest({ testId: item.testId, from: LEARNING_ROUTES.saved })}
        >
          {copy.openTest}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={change.isPending}
          onClick={() => change.mutate(() => studyApi.removeQuestion(item.questionId))}
        >
          {copy.remove}
        </Button>
      </div>
    </article>
  );
}

export function SavedQuestionList({ items }: { items: readonly SavedQuestionItem[] }) {
  if (items.length === 0) return <EmptyState title={t.learning.study.questions.empty} />;
  return (
    <div className="flex flex-col gap-4">
      {items.map((item) => (
        <QuestionCard key={item.questionId} item={item} />
      ))}
    </div>
  );
}

export function SavedTopicList({ items }: { items: readonly SavedTopicItem[] }) {
  const copy = t.learning.study.topics;
  const change = useSavedMutation();

  if (items.length === 0) return <EmptyState title={copy.empty} />;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {items.map((item) => (
        <article key={item.id} className={CARD}>
          <p className="text-body-xs text-muted-foreground">{item.subject}</p>
          <h3 className="text-h3 text-foreground break-words">{item.topic}</h3>
          <p className="text-body-sm text-muted-foreground">
            {format(t.learning.common.count, {
              count: item.testCount,
              word: pluralizeUk(item.testCount, t.learning.common.tests),
            })}
          </p>
          <div className="flex flex-wrap gap-2">
            <LinkButton
              href={`/cabinet/bases?${new URLSearchParams({ subject: item.subject, topic: item.topic })}`}
            >
              {copy.open}
            </LinkButton>
            <Button
              type="button"
              variant="ghost"
              disabled={change.isPending}
              onClick={() => change.mutate(() => studyApi.removeTopic(item.id))}
            >
              {copy.remove}
            </Button>
          </div>
        </article>
      ))}
    </div>
  );
}
