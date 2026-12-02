import type { ReviewDetail, ReviewGradeInput, ReviewListItem } from '@formula/shared';

import { apiFetch } from '@/lib/api-client';

export type ReviewQueueStatus = 'pending_review' | 'reviewed';

/** Оцінювання ситуативних відповідей. Api потребує секції `reviews`. */
export const reviewsApi = {
  list: (status: ReviewQueueStatus) =>
    apiFetch<ReviewListItem[]>(
      status === 'reviewed' ? '/admin/reviews?status=reviewed' : '/admin/reviews',
    ),
  get: (attemptId: string) => apiFetch<ReviewDetail>(`/admin/reviews/${attemptId}`),
  /** Кожне питання спроби потребує оцінки; на пропущені або завеликі бали api відповідає 400. */
  submit: (attemptId: string, grades: ReviewGradeInput[]) =>
    apiFetch<ReviewDetail>(`/admin/reviews/${attemptId}`, { method: 'PUT', body: { grades } }),
};
