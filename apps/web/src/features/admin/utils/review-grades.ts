import type { ResultQuestion, ReviewGradeInput } from '@formula/shared';

/** Що рецензент ввів для одного питання. */
export interface GradeDraft {
  /** Оцінка в тому вигляді, як введена ("4", "2,5"). */
  score: string;
  comment: string;
}

/** Оцінки можуть мати до двох знаків після коми (правило api); форма пропонує крок 0.5. */
const SCORE_PATTERN = /^\d+([.,]\d{1,2})?$/;

/** "2,5" -> 2.5. `null`, коли текст порожній, не число або поза межами 0..max. */
export function parseScore(text: string, max: number): number | null {
  const trimmed = text.trim();
  if (!SCORE_PATTERN.test(trimmed)) return null;

  const value = Number(trimmed.replace(',', '.'));
  return value >= 0 && value <= max ? value : null;
}

/** Початкові значення форми: те, що збережено, або порожні поля для роботи, яку ще ніхто не оцінював. */
export function toGradeDrafts(questions: ResultQuestion[]): Record<string, GradeDraft> {
  return Object.fromEntries(
    questions.map((question) => [
      question.id,
      {
        score: question.score === null ? '' : String(question.score).replace('.', ','),
        comment: question.reviewerComment ?? '',
      },
    ]),
  );
}

/** Тіло `PUT /admin/reviews/:attemptId` або `null`, поки якесь питання не має валідної оцінки. */
export function toGradeInputs(
  questions: ResultQuestion[],
  drafts: Record<string, GradeDraft>,
): ReviewGradeInput[] | null {
  const grades: ReviewGradeInput[] = [];

  for (const question of questions) {
    const draft = drafts[question.id];
    const score = draft ? parseScore(draft.score, question.maxScore) : null;
    if (!draft || score === null) return null;

    const comment = draft.comment.trim();
    grades.push({ questionId: question.id, score, comment: comment === '' ? null : comment });
  }

  return grades;
}
