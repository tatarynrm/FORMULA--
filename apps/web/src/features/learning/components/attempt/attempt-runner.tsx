'use client';

import {
  type AnswerFeedback,
  type AttemptSession,
  ERROR_CODES,
  type StudentQuestion,
} from '@formula/shared';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { format } from '@/lib/format';
import { t } from '@/locales';

import { attemptsApi } from '../../api/attempts-api';
import { TEXT_SAVE_DEBOUNCE_MS } from '../../constants';
import { hasErrorCode } from '../../hooks/query-keys';
import { useAnswerSaver } from '../../hooks/use-answer-saver';
import { useDiscardAttempt, useFinishAttempt } from '../../hooks/use-attempts';
import { useBeforeUnload } from '../../hooks/use-before-unload';
import { LEARNING_ROUTES, resolveBackTarget } from '../../utils/paths';
import { clockOffsetMs } from '../../utils/time';
import { PageBackHeader } from '../page-back-header';
import { SaveQuestionButton } from '@/features/study/components/save-buttons';

import { DiscardExamDialog, LeaveDialog, SkippedDialog, TimeOverDialog } from './attempt-dialogs';
import { AttemptTimer } from './attempt-timer';
import { type ChipState, QuestionNavigator } from './question-navigator';
import { QuestionView } from './question-view';

// ---- Локальний стан будується один раз зі знімка, який надіслав api ----

function selectionsOf(session: AttemptSession): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const answer of session.answers) {
    if (answer.optionIds.length > 0) result[answer.questionId] = [...answer.optionIds];
  }
  return result;
}

function textsOf(session: AttemptSession): Record<string, string> {
  const result: Record<string, string> = {};
  for (const answer of session.answers) {
    if (answer.textAnswer) result[answer.questionId] = answer.textAnswer;
  }
  return result;
}

function feedbacksOf(session: AttemptSession): Record<string, AnswerFeedback> {
  const result: Record<string, AnswerFeedback> = {};
  for (const answer of session.answers) {
    if (answer.feedback) result[answer.questionId] = answer.feedback;
  }
  return result;
}

/** Відновлена спроба відкривається на першому питанні без відповіді (на останньому, якщо відповіли на всі). */
function startIndexOf(session: AttemptSession): number {
  const answered = new Set(
    session.answers
      .filter((answer) => answer.optionIds.length > 0 || (answer.textAnswer ?? '').trim() !== '')
      .map((answer) => answer.questionId),
  );
  const firstOpen = session.questions.findIndex((question) => !answered.has(question.id));
  return firstOpen === -1 ? Math.max(0, session.questions.length - 1) : firstOpen;
}

function lettersOf(question: StudentQuestion, feedback: AnswerFeedback): string {
  return question.options
    .filter((option) => feedback.correctOptionIds.includes(option.id))
    .map((option) => option.letter)
    .join(', ');
}

interface AttemptRunnerProps {
  session: AttemptSession;
  /** Коли сесія дійшла до браузера (годинник пристрою, мс): з цим порівнюється `session.serverNow`. */
  receivedAt: number;
  /** Сторінка, з якої почали тест; вихід чи завершення веде назад на неї. */
  from: string | null;
  /** Перезавантажити спробу з api (відповіді на екрані вже не збігаються зі збереженими). */
  onResync: () => void;
}

/**
 * Проходження тесту питання за питанням. Без пояснень кожна зміна тихо зберігається і її можна
 * міняти до кінця; з поясненнями студент підтверджує відповідь, після чого вона остаточна й
 * показує свій фідбек. Екзамен (буклети, AMPS) можна лише завершити або викинути.
 * Спроба з часом відлічує його за серверним годинником і сама завершується на нулі. Завершення
 * з питаннями без відповіді спершу перепитує.
 */
export function AttemptRunner({ session, receivedAt, from, onResync }: AttemptRunnerProps) {
  const copy = t.learning.attempt;
  const router = useRouter();
  const { attempt, test, questions, deadlineAt } = session;
  const situational = test.kind === 'situational';
  const explanationMode = attempt.explanationsEnabled && !situational;
  const exam = attempt.mode === 'exam';
  // Відлік не має залежати від годинника пристрою, який може йти хвилинами не так.
  const serverClockOffset = clockOffsetMs(session.serverNow, receivedAt);

  const [index, setIndex] = useState(() => startIndexOf(session));
  const [selections, setSelections] = useState(() => selectionsOf(session));
  const [texts, setTexts] = useState(() => textsOf(session));
  const [feedbacks, setFeedbacks] = useState(() => feedbacksOf(session));
  /** Питання, від яких студент пішов далі; ті з них, що без відповіді, вважаються "пропущеними". */
  const [left, setLeft] = useState<ReadonlySet<string>>(() => new Set());
  const [announcement, setAnnouncement] = useState('');
  const [submitFailedFor, setSubmitFailedFor] = useState<string | null>(null);

  const [skippedNumbers, setSkippedNumbers] = useState<number[]>([]);
  const [skippedOpen, setSkippedOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [flagged, setFlagged] = useState<ReadonlySet<string>>(() => new Set(session.flaggedIds));
  const [flagFailed, setFlagFailed] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [discardFailed, setDiscardFailed] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<'save' | 'finish' | null>(null);
  const [timeOver, setTimeOver] = useState(false);
  const [resultReady, setResultReady] = useState(false);

  const finishingRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRenderRef = useRef(true);

  const finishAttempt = useFinishAttempt();
  const discardAttempt = useDiscardAttempt();
  const submitAnswer = useMutation({
    mutationFn: ({ questionId, optionIds }: { questionId: string; optionIds: string[] }) =>
      attemptsApi.saveAnswer(attempt.id, questionId, { optionIds }),
  });
  const saver = useAnswerSaver({
    attemptId: attempt.id,
    onClosed: handleClosed,
    onRefused: onResync,
  });

  useBeforeUnload(!finishing && !discarding);

  // Після переходу на інше питання скрінрідер має почати з його тексту.
  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  const question = questions[index];
  if (!question) return null;

  function isAnswered(questionId: string): boolean {
    if (situational) return (texts[questionId] ?? '').trim() !== '';
    if (explanationMode) return feedbacks[questionId] !== undefined;
    return (selections[questionId]?.length ?? 0) > 0;
  }

  function chipStateOf(target: StudentQuestion): ChipState {
    const feedback = feedbacks[target.id];
    if (explanationMode && feedback) return feedback.isCorrect ? 'correct' : 'wrong';
    if (isAnswered(target.id)) return 'answered';
    return left.has(target.id) ? 'skipped' : 'unanswered';
  }

  // ---- Навігація ----

  function goTo(next: number) {
    if (next < 0 || next >= questions.length || next === index) return;
    const leaving = questions[index];
    if (leaving) setLeft((current) => new Set(current).add(leaving.id));
    setAnnouncement('');
    setSubmitFailedFor(null);
    // Письмові відповіді надсилаються до відкриття наступного питання.
    void saver.flush();
    setIndex(next);
  }

  // ---- Відповіді ----

  function handleSaveFailure(error: unknown, questionId: string) {
    // Тим часом відповіли деінде: те, що на екрані, застаріло, тож завантажуємо збережений стан знову.
    // Адмін забрав доступ: перезавантаження відповість замком замість тесту.
    if (hasErrorCode(error, ERROR_CODES.ANSWER_FINAL, ERROR_CODES.FORBIDDEN)) {
      onResync();
      return;
    }
    // Спробу закрито (вийшов час або її завершили на іншому пристрої): закриваємо й тут.
    if (hasErrorCode(error, ERROR_CODES.TIME_OVER, ERROR_CODES.ATTEMPT_FINISHED)) {
      void finish({ force: true });
      return;
    }
    setSubmitFailedFor(questionId);
  }

  async function submitExplained(target: StudentQuestion, optionIds: string[]) {
    const previous = selections[target.id] ?? [];
    setSelections((current) => ({ ...current, [target.id]: optionIds }));
    setSubmitFailedFor(null);

    try {
      const result = await submitAnswer.mutateAsync({ questionId: target.id, optionIds });
      const feedback = result.feedback;
      if (feedback) {
        setFeedbacks((current) => ({ ...current, [target.id]: feedback }));
        setAnnouncement(
          feedback.isCorrect
            ? copy.feedback.correct
            : `${copy.feedback.wrong}. ${format(copy.feedback.correctAnswer, { letters: lettersOf(target, feedback) })}`,
        );
      }
    } catch (error) {
      setSelections((current) => ({ ...current, [target.id]: previous }));
      handleSaveFailure(error, target.id);
    }
  }

  function toggleOption(target: StudentQuestion, optionId: string) {
    if (feedbacks[target.id] || submitAnswer.isPending || finishing) return;

    const current = selections[target.id] ?? [];
    const next = target.multiple
      ? current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId]
      : [optionId];

    setSelections((previous) => ({ ...previous, [target.id]: next }));
    if (!explanationMode) saver.enqueue(target.id, { optionIds: next });
  }

  function clearAnswer(target: StudentQuestion) {
    setSelections((previous) => ({ ...previous, [target.id]: [] }));
    saver.enqueue(target.id, { optionIds: [] });
  }

  // ---- Позначки ----

  function toggleFlag(questionId: string) {
    const on = !flagged.has(questionId);
    const apply = (value: boolean) =>
      setFlagged((current) => {
        const result = new Set(current);
        if (value) result.add(questionId);
        else result.delete(questionId);
        return result;
      });
    apply(on);
    setFlagFailed(false);
    attemptsApi.flag(attempt.id, questionId, on).catch(() => {
      apply(!on);
      setFlagFailed(true);
    });
  }

  function changeText(target: StudentQuestion, value: string) {
    setTexts((previous) => ({ ...previous, [target.id]: value }));
    saver.enqueue(target.id, { textAnswer: value }, TEXT_SAVE_DEBOUNCE_MS);
  }

  // ---- Завершення ----

  function requestFinish() {
    const missing = questions.flatMap((item, position) =>
      isAnswered(item.id) ? [] : [position + 1],
    );
    if (missing.length > 0) {
      setSkippedNumbers(missing);
      setSkippedOpen(true);
      return;
    }
    void finish();
  }

  /**
   * Надсилає те, що ще чекає, потім закриває спробу. `force` завершує, навіть якщо якусь відповідь
   * не вдалось зберегти (час вийшов). `auto` чекає на діалозі "час вийшов", а не відкриває результат.
   */
  async function finish(options: { force?: boolean; auto?: boolean } = {}) {
    if (finishingRef.current) return;
    finishingRef.current = true;
    setFinishing(true);
    setFinishError(null);

    const failed = await saver.flush();
    if (failed.length > 0 && !options.force) {
      finishingRef.current = false;
      setFinishing(false);
      setFinishError('save');
      return;
    }

    try {
      await finishAttempt.mutateAsync(attempt.id);
      if (options.auto) {
        setResultReady(true);
        return;
      }
      router.replace(LEARNING_ROUTES.result(attempt.id, from));
    } catch {
      finishingRef.current = false;
      setFinishing(false);
      setFinishError('finish');
    }
  }

  /** Api відхилило відповідь, бо спробу закрито (вийшов час або її завершили деінде). */
  function handleClosed() {
    void finish({ force: true });
  }

  function handleExpire() {
    if (finishingRef.current) return;
    setTimeOver(true);
    void finish({ force: true, auto: true });
  }

  /** "Назад" of an exam: nothing is kept. */
  async function discard() {
    // Зупиняє таймер і пізні збереження, щоб вони не завершили спробу, яку видаляють.
    finishingRef.current = true;
    setDiscarding(true);
    setDiscardFailed(false);
    try {
      await discardAttempt.mutateAsync({ attemptId: attempt.id, testId: test.id });
      router.replace(resolveBackTarget(from, test).href);
    } catch {
      finishingRef.current = false;
      setDiscarding(false);
      setDiscardFailed(true);
    }
  }

  async function leave() {
    await saver.flush();
    router.push(resolveBackTarget(from, test).href);
  }

  const states = questions.map(chipStateOf);
  const isLast = index === questions.length - 1;
  const selection = selections[question.id] ?? [];
  /** З поясненнями обрана відповідь рахується лише після підтвердження. */
  const awaitsConfirmation =
    explanationMode && feedbacks[question.id] === undefined && selection.length > 0;
  const confirmsOnNext = !exam && !explanationMode && !situational && selection.length > 0;

  function firstMissing(): number {
    return (skippedNumbers[0] ?? 1) - 1;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageBackHeader
        title={test.title}
        subtitle={
          test.subtopicTitle
            ? format(t.learning.common.subtopicOf, { subtopic: test.subtopicTitle })
            : copy.subtitle[test.kind]
        }
        onBack={() => setLeaveOpen(true)}
        backLabel={copy.leave}
        actions={
          <Button type="button" onClick={requestFinish} disabled={finishing}>
            {copy.finish}
          </Button>
        }
      />

      <QuestionNavigator
        states={states}
        flagged={questions.map((item) => flagged.has(item.id))}
        current={index}
        onSelect={goTo}
      />

      {deadlineAt ? (
        <div className="bg-secondary rounded-2xl px-4 py-3">
          <AttemptTimer
            deadlineAt={deadlineAt}
            clockOffsetMs={serverClockOffset}
            onExpire={handleExpire}
          />
        </div>
      ) : null}

      <QuestionView
        key={question.id}
        question={question}
        number={index + 1}
        total={questions.length}
        situational={situational}
        explanationMode={explanationMode}
        exam={exam}
        flagged={flagged.has(question.id)}
        onToggleFlag={() => toggleFlag(question.id)}
        saveButton={<SaveQuestionButton questionId={question.id} />}
        selection={selection}
        text={texts[question.id] ?? ''}
        feedback={feedbacks[question.id] ?? null}
        submitting={submitAnswer.isPending}
        submitFailed={submitFailedFor === question.id}
        saveStatus={saver.statuses[question.id]}
        headingRef={headingRef}
        onToggleOption={(optionId) => toggleOption(question, optionId)}
        onClear={() => clearAnswer(question)}
        onTextChange={(value) => changeText(question, value)}
        onTextBlur={() => void saver.flush()}
        onRetrySave={() => saver.retry(question.id)}
      />

      <div className="flex items-center justify-between gap-3">
        {/* In an exam "Назад" leaves it; earlier questions are reached through the strip above. */}
        <Button
          type="button"
          variant="secondary"
          onClick={() => (exam ? setLeaveOpen(true) : goTo(index - 1))}
          disabled={!exam && index === 0}
        >
          {copy.previous}
        </Button>
        {awaitsConfirmation ? (
          <Button
            type="button"
            onClick={() => void submitExplained(question, selection)}
            disabled={submitAnswer.isPending || finishing}
          >
            {copy.confirmAnswer}
          </Button>
        ) : isLast ? (
          <Button type="button" onClick={requestFinish} disabled={finishing}>
            {finishing && !timeOver ? copy.finishing : copy.finishTest}
          </Button>
        ) : (
          <Button type="button" onClick={() => goTo(index + 1)}>
            {confirmsOnNext ? copy.confirmAndNext : copy.next}
          </Button>
        )}
      </div>

      {flagFailed ? (
        <p role="alert" className="text-body-sm text-input-error-text">
          {copy.flagError}
        </p>
      ) : null}

      {finishError && !timeOver ? (
        <p role="alert" className="text-body-sm text-input-error-text">
          {finishError === 'save' ? copy.finishSaveError : copy.finishError}
        </p>
      ) : null}

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <SkippedDialog
        open={skippedOpen}
        onOpenChange={setSkippedOpen}
        numbers={skippedNumbers}
        onReturn={() => goTo(firstMissing())}
        onContinue={() => void finish()}
      />
      {exam ? (
        <DiscardExamDialog
          open={leaveOpen}
          onOpenChange={setLeaveOpen}
          busy={discarding}
          failed={discardFailed}
          onConfirm={() => void discard()}
        />
      ) : (
        <LeaveDialog
          open={leaveOpen}
          onOpenChange={setLeaveOpen}
          timed={deadlineAt !== null}
          onConfirm={() => void leave()}
        />
      )}
      <TimeOverDialog
        open={timeOver}
        ready={resultReady}
        failed={finishError !== null}
        onOpenResult={() => router.replace(LEARNING_ROUTES.result(attempt.id, from))}
        onRetry={() => void finish({ force: true, auto: true })}
      />
    </div>
  );
}
