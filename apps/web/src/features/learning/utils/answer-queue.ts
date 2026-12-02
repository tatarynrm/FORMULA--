import type { SaveAnswerInput } from '../api/attempts-api';

export type SaveStatus = 'saving' | 'saved' | 'error';

interface QueueEntry {
  /** Найновіше значення, яке ще не відправлено. Старіші невідправлені відкидаються: перемагає останній запис. */
  pending: SaveAnswerInput | null;
  running: boolean;
  /** Значення, яке не вдалося зберегти; лишається, щоб "ще раз" могло відправити його знову. */
  failed: SaveAnswerInput | null;
  /** Таймер debounce для письмової відповіді. */
  timer: ReturnType<typeof setTimeout> | null;
}

export interface AnswerQueueOptions {
  /** Відправляє одну відповідь. Відхиляється помилкою api, якщо її не прийнято. */
  send: (questionId: string, payload: SaveAnswerInput) => Promise<void>;
  onStatus: (questionId: string, status: SaveStatus) => void;
  /** Визначає, чи помилка означає "спробу закрито": час вийшов або її завершили деінде. */
  isClosedError: (error: unknown) => boolean;
  /** Визначає, чи помилка означає, що студент більше не може проходити цей тест (доступ відкликано). */
  isRefusedError: (error: unknown) => boolean;
}

/**
 * Відправляє в api відповіді, які можна змінювати до кінця (режим іспиту й письмові відповіді).
 * Запити одного питання не перетинаються, тож повільний старий запит не затре новішу відповідь: поки
 * один у польоті, чекає лише найновіше значення. `flush` завершується, коли все відправлено.
 */
export class AnswerQueue {
  private readonly entries = new Map<string, QueueEntry>();
  private waiters: Array<() => void> = [];
  private closedHandler: () => void = () => undefined;
  private refusedHandler: () => void = () => undefined;

  constructor(private readonly options: AnswerQueueOptions) {}

  /** Що робити, коли api повідомляє, що спробу закрито (час вийшов або її завершили деінде). */
  setClosedHandler = (handler: () => void): void => {
    this.closedHandler = handler;
  };

  /** Що робити, коли api відхиляє відповідь, бо доступ до тесту відкликано. */
  setRefusedHandler = (handler: () => void): void => {
    this.refusedHandler = handler;
  };

  /** Зберігає `payload` для питання: одразу або після `delayMs` тиші (для тексту, який ще друкують). */
  enqueue = (questionId: string, payload: SaveAnswerInput, delayMs = 0): void => {
    const entry = this.entryOf(questionId);
    entry.pending = payload;
    entry.failed = null;
    if (entry.timer !== null) clearTimeout(entry.timer);
    entry.timer = null;

    if (delayMs > 0) {
      entry.timer = setTimeout(() => {
        entry.timer = null;
        void this.run(questionId);
      }, delayMs);
      return;
    }
    void this.run(questionId);
  };

  /** Відправляє значення, яке не вдалося зберегти, ще раз. */
  retry = (questionId: string): void => {
    const entry = this.entries.get(questionId);
    if (!entry?.failed) return;
    entry.pending = entry.failed;
    entry.failed = null;
    void this.run(questionId);
  };

  /** Відправляє все, що чекає. Повертає id питань, які так і не вдалося зберегти. */
  flush = async (): Promise<string[]> => {
    for (const [questionId, entry] of this.entries) {
      if (entry.timer !== null) {
        clearTimeout(entry.timer);
        entry.timer = null;
      }
      if (entry.pending && !entry.running) void this.run(questionId);
    }

    while ([...this.entries.values()].some((entry) => entry.running)) {
      await new Promise<void>((resolve) => this.waiters.push(resolve));
    }

    return [...this.entries]
      .filter(([, entry]) => entry.failed !== null)
      .map(([questionId]) => questionId);
  };

  private entryOf(questionId: string): QueueEntry {
    let entry = this.entries.get(questionId);
    if (!entry) {
      entry = { pending: null, running: false, failed: null, timer: null };
      this.entries.set(questionId, entry);
    }
    return entry;
  }

  private async run(questionId: string): Promise<void> {
    const entry = this.entries.get(questionId);
    if (!entry || entry.running) return;

    entry.running = true;
    this.options.onStatus(questionId, 'saving');

    try {
      while (entry.pending) {
        const payload = entry.pending;
        entry.pending = null;

        try {
          await this.options.send(questionId, payload);
          entry.failed = null;
        } catch (error) {
          // Поки цей запит був у польоті, відповідь змінилась: його замінює нове значення.
          if (entry.pending) continue;

          this.options.onStatus(questionId, 'error');
          if (this.options.isClosedError(error)) {
            this.closedHandler();
          } else if (this.options.isRefusedError(error)) {
            this.refusedHandler();
          } else {
            entry.failed = payload;
          }
          return;
        }
      }
      this.options.onStatus(questionId, 'saved');
    } finally {
      entry.running = false;
      const waiters = this.waiters;
      this.waiters = [];
      for (const wake of waiters) wake();
    }
  }
}
