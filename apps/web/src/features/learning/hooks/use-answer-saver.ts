'use client';

import { ERROR_CODES } from '@formula/shared';
import { useEffect, useState } from 'react';

import { attemptsApi } from '../api/attempts-api';
import { AnswerQueue, type SaveStatus } from '../utils/answer-queue';
import { hasErrorCode } from './query-keys';

export type { SaveStatus };

interface UseAnswerSaverOptions {
  attemptId: string;
  /** api відхилив відповідь, бо спробу закрито (час вийшов або її завершили деінде). */
  onClosed: () => void;
  /** api відхилив відповідь, бо студент втратив доступ до підтеми (`FORBIDDEN`). */
  onRefused: () => void;
}

/**
 * Автозбереження відповідей, які можна змінювати до кінця (режим іспиту й письмові відповіді), див. `AnswerQueue`.
 * `statuses` показує для кожного питання, чи його остання відповідь зберігається, збережена чи не вдалося.
 */
export function useAnswerSaver({ attemptId, onClosed, onRefused }: UseAnswerSaverOptions) {
  const [statuses, setStatuses] = useState<Record<string, SaveStatus>>({});

  // Одна черга на кожен змонтований runner; runner прив'язаний до своєї спроби, тож `attemptId` під ним не змінюється.
  const [queue] = useState(
    () =>
      new AnswerQueue({
        send: async (questionId, payload) => {
          await attemptsApi.saveAnswer(attemptId, questionId, payload);
        },
        onStatus: (questionId, status) =>
          setStatuses((previous) =>
            previous[questionId] === status ? previous : { ...previous, [questionId]: status },
          ),
        isClosedError: (error) =>
          hasErrorCode(error, ERROR_CODES.TIME_OVER, ERROR_CODES.ATTEMPT_FINISHED),
        isRefusedError: (error) => hasErrorCode(error, ERROR_CODES.FORBIDDEN),
      }),
  );

  // Обробники замінюються на кожному рендері, тому завжди бачать актуальний стан runner.
  useEffect(() => {
    queue.setClosedHandler(onClosed);
    queue.setRefusedHandler(onRefused);
  });

  // Вихід з екрана не повинен губити щойно набрані останні слова.
  useEffect(
    () => () => {
      void queue.flush();
    },
    [queue],
  );

  return { statuses, enqueue: queue.enqueue, flush: queue.flush, retry: queue.retry };
}
