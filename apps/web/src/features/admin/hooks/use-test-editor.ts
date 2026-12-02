'use client';

import type { AdminTest, ContentStatus } from '@formula/shared';
import { useId, useMemo, useReducer, useState } from 'react';

import { t } from '@/locales';

import type { TestSettingsDraft, ValidationProblem } from '../types';
import { describeApiError } from '../utils/api-error';
import { applySavedIds, draftReducer, toDraft, toQuestionInputs } from '../utils/question-draft';
import { scrollToElement } from '../utils/scroll';
import {
  type SettingsScope,
  settingsFromTest,
  settingsSnapshot,
  settingsToPatch,
} from '../utils/test-settings';
import { validateTest } from '../utils/test-validation';
import { useTestMutations } from './use-admin-tests';
import { useUnsavedChangesWarning } from './use-unsaved-changes-warning';

/** Для чого запит у польоті. Поки він є, усе заблоковано. */
export type WorkKind = 'save' | 'publish' | 'other';

export interface EditorNotice {
  kind: 'error' | 'success';
  text: string;
}

interface UseTestEditorOptions {
  /** Збережений тест. Редактор копіює його один раз; для іншого тесту змонтуй новий редактор (через key). */
  initial: AdminTest;
  scope: SettingsScope;
  /** Викликається після видалення тесту (тоді редактор-сторінка переходить до списку). */
  onDeleted?: () => void;
}

const EMPTY_KEYS: ReadonlySet<string> = new Set();

/**
 * Стан і дії одного редактора тесту: налаштування, чернетка питань, що невалідне та
 * збереження / публікація / зняття з публікації / видалення. Редактор-сторінка (бази, буклети, AMPS) і
 * вбудований редактор підтеми користуються ним спільно й відрізняються лише розкладкою.
 *
 * Форма копіює `initial` один раз; правки живуть тут, доки їх не збережено.
 */
export function useTestEditor({ initial, scope, onDeleted }: UseTestEditorOptions) {
  const copy = t.adminContent.testEditor;
  const { update, saveQuestions, remove } = useTestMutations();
  const anchor = useId();
  // Вид визначає, як виглядають питання; api дозволяє змінити його лише поки питань немає,
  // і тоді редактор монтується заново.
  const { kind } = initial;

  /** Тест у тому вигляді, в якому він збережений на сервері, наскільки це відомо редактору. */
  const [stored, setStored] = useState<AdminTest>(initial);
  const [settings, setSettings] = useState<TestSettingsDraft>(() => settingsFromTest(initial));
  const [questions, dispatch] = useReducer(draftReducer, initial.questions, toDraft);
  // Тексти того, що востаннє завантажили чи зберегли, щоб знати, чи є що зберігати.
  const [baseline, setBaseline] = useState(() => ({
    settings: settingsSnapshot(settingsFromTest(initial), scope),
    questions: JSON.stringify(toQuestionInputs(toDraft(initial.questions), kind)),
  }));
  const [working, setWorking] = useState<WorkKind | null>(null);
  const [notice, setNotice] = useState<EditorNotice | null>(null);
  // Після заблокованого збереження чи публікації проблеми підсвічуються червоним; новий тест не стартує червоним.
  const [showProblems, setShowProblems] = useState(false);

  const status: ContentStatus = stored.status;
  const published = status === 'published';

  const settingsKey = settingsSnapshot(settings, scope);
  const questionsKey = useMemo(
    () => JSON.stringify(toQuestionInputs(questions, kind)),
    [questions, kind],
  );
  const settingsDirty = settingsKey !== baseline.settings;
  const questionsDirty = questionsKey !== baseline.questions;
  const dirty = settingsDirty || questionsDirty;
  useUnsavedChangesWarning(dirty);

  const problems = useMemo(
    () => validateTest({ kind, settings, scope, questions }),
    [kind, settings, scope, questions],
  );
  const invalidKeys = useMemo(
    () =>
      new Set(
        problems
          .map((problem) => problem.questionKey)
          .filter((key): key is string => key !== undefined),
      ),
    [problems],
  );

  function changeSettings(changes: Partial<TestSettingsDraft>) {
    setSettings((current) => ({ ...current, ...changes }));
  }

  function goTo(problem: ValidationProblem) {
    if (problem.questionKey) scrollToElement(`question-${problem.questionKey}`);
    else scrollToElement(`${anchor}-${problem.id === 'no-questions' ? 'questions' : 'settings'}`);
  }

  /** Блокує дію, поки є проблеми: показує їх і веде адміна до першої. */
  function refuse(blocking: ValidationProblem[], text: string): boolean {
    const first = blocking[0];
    if (!first) return false;

    setShowProblems(true);
    setNotice({ kind: 'error', text });
    goTo(first);
    return true;
  }

  /**
   * Надсилає зміни: спершу налаштування, потім усі питання. Повертає збережений тест або `null`,
   * якщо щось не вдалось (що саме, каже сповіщення).
   */
  async function persist(): Promise<AdminTest | null> {
    try {
      let current = stored;
      let questionsBaseline = baseline.questions;

      if (settingsDirty) {
        current = await update.mutateAsync({
          id: current.id,
          patch: settingsToPatch(settings, scope),
        });
        setStored(current);
      }

      if (questionsDirty) {
        current = await saveQuestions.mutateAsync({
          id: current.id,
          questions: toQuestionInputs(questions, kind),
        });
        setStored(current);
        // Нові питання й варіанти отримали id; зберігаємо їх, щоб наступне збереження оновлювало на місці.
        const withIds = applySavedIds(questions, current.questions);
        dispatch({ type: 'replace', questions: withIds });
        questionsBaseline = JSON.stringify(toQuestionInputs(withIds, kind));
      }

      setBaseline({ settings: settingsKey, questions: questionsBaseline });
      return current;
    } catch (error) {
      setNotice({ kind: 'error', text: describeApiError(error, copy.saveError) });
      return null;
    }
  }

  async function withBusy(work: WorkKind, action: () => Promise<void>) {
    setWorking(work);
    setNotice(null);
    try {
      await action();
    } finally {
      setWorking(null);
    }
  }

  async function save() {
    if (!dirty) return;
    // Опублікований тест має лишатись валідним, тому блокує кожна проблема; чернетці потрібне лише те, чого вимагає api.
    const blocking = published ? problems : problems.filter((problem) => problem.blocksSave);
    if (refuse(blocking, published ? copy.publishedNeedsValid : copy.cannotSave)) return;

    await withBusy('save', async () => {
      if (await persist()) setNotice({ kind: 'success', text: copy.saved });
    });
  }

  async function publish() {
    if (refuse(problems, copy.publishBlocked)) return;

    await withBusy('publish', async () => {
      const current = dirty ? await persist() : stored;
      if (!current) return;

      try {
        setStored(await update.mutateAsync({ id: current.id, patch: { status: 'published' } }));
        setShowProblems(false);
        setNotice({ kind: 'success', text: copy.publishedNow });
      } catch (error) {
        // Api відповідає 409 з причиною (наприклад "Question 2 has no correct option").
        setNotice({ kind: 'error', text: describeApiError(error, copy.publishError) });
      }
    });
  }

  async function unpublish() {
    const { id } = stored;

    await withBusy('other', async () => {
      try {
        setStored(await update.mutateAsync({ id, patch: { status: 'draft' } }));
        setNotice({ kind: 'success', text: copy.unpublishedNow });
      } catch (error) {
        setNotice({ kind: 'error', text: describeApiError(error, copy.unpublishError) });
      }
    });
  }

  async function deleteTest() {
    const { id } = stored;

    await withBusy('other', async () => {
      try {
        await remove.mutateAsync(id);
        onDeleted?.();
      } catch (error) {
        setNotice({ kind: 'error', text: describeApiError(error, copy.deleteError) });
      }
    });
  }

  // Повідомлення про успіх належить збереженому стану; нові правки роблять його неактуальним.
  const visibleNotice = notice && !(notice.kind === 'success' && dirty) ? notice : null;

  return {
    kind,
    /** Префікс id елементів, які розкладка дає блокам налаштувань і питань. */
    anchor,
    stored,
    status,
    published,
    settings,
    changeSettings,
    questions,
    dispatch,
    problems,
    /** Питання, які обвести червоним. */
    invalidKeys: showProblems || published ? invalidKeys : EMPTY_KEYS,
    /** Малює список проблем червоним. */
    emphasizeProblems: showProblems || published,
    dirty,
    working,
    busy: working !== null,
    notice: visibleNotice,
    goTo,
    save,
    publish,
    unpublish,
    deleteTest,
  };
}

export type TestEditorController = ReturnType<typeof useTestEditor>;
