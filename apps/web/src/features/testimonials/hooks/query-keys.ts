import type { TestimonialStatus } from '@formula/shared';

export const testimonialKeys = {
  /** Опубліковані відгуки лендингу. */
  public: ['testimonials', 'public'] as const,
  /** Відгуки автора, що увійшов в акаунт. */
  mine: ['testimonials', 'mine'] as const,
  /** Усе, що стосується сторінки модерації. */
  admin: ['admin', 'testimonials'] as const,
  adminList: (status: TestimonialStatus) => ['admin', 'testimonials', 'list', status] as const,
  counts: ['admin', 'testimonials', 'counts'] as const,
};
