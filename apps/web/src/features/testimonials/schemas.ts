import { AUTH, TESTIMONIALS, UA_PHONE_PATTERN } from '@formula/shared';
import { z } from 'zod';

import { format } from '@/lib/format';
import { t } from '@/locales';

const errors = t.testimonials.form.errors;

const text = z
  .string()
  .trim()
  .min(TESTIMONIALS.TEXT_MIN_LENGTH, format(errors.textMin, { min: TESTIMONIALS.TEXT_MIN_LENGTH }))
  .max(TESTIMONIALS.TEXT_MAX_LENGTH, format(errors.textMax, { max: TESTIMONIALS.TEXT_MAX_LENGTH }));

/** Порожнє значення можна (телефон необов'язковий), інакше формат такий: +380 98 938 55 85. */
const optionalPhone = z
  .string()
  .refine((value) => value === '' || UA_PHONE_PATTERN.test(value), errors.phoneFormat);

const emailField = z
  .string()
  .trim()
  .min(1, errors.emailRequired)
  .pipe(z.email(errors.emailInvalid));

const rating = z
  .number()
  .int()
  .min(TESTIMONIALS.RATING_MIN, errors.ratingRequired)
  .max(TESTIMONIALS.RATING_MAX, errors.ratingRequired);

/**
 * Форма відгуку. Автору, що увійшов, ім'я вводити не треба (api бере його з акаунта),
 * гість мусить: це перемикає `requireName`. `website` це приховане поле-пастка для ботів.
 */
export const createTestimonialFormSchema = (requireName: boolean) =>
  z.object({
    name: requireName
      ? z
          .string()
          .trim()
          .min(AUTH.NAME_MIN_LENGTH, errors.nameRequired)
          .max(AUTH.NAME_MAX_LENGTH, format(errors.nameMax, { max: AUTH.NAME_MAX_LENGTH }))
      : z.string(),
    surname: requireName
      ? z
          .string()
          .trim()
          .min(AUTH.SURNAME_MIN_LENGTH, errors.surnameRequired)
          .max(AUTH.SURNAME_MAX_LENGTH, format(errors.nameMax, { max: AUTH.SURNAME_MAX_LENGTH }))
      : z.string(),
    email: requireName ? emailField : z.string(),
    phone: optionalPhone,
    rating,
    text,
    website: z.string(),
  });

export type TestimonialFormValues = z.infer<ReturnType<typeof createTestimonialFormSchema>>;

/** Що адмін може змінити перед публікацією. */
export const editTestimonialFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(AUTH.NAME_MIN_LENGTH, errors.nameRequired)
    .max(AUTH.NAME_MAX_LENGTH, format(errors.nameMax, { max: AUTH.NAME_MAX_LENGTH })),
  surname: z
    .string()
    .trim()
    .min(AUTH.SURNAME_MIN_LENGTH, errors.surnameRequired)
    .max(AUTH.SURNAME_MAX_LENGTH, format(errors.nameMax, { max: AUTH.SURNAME_MAX_LENGTH })),
  /** Порожнє значення лишає email як є (у старого відгуку його може не бути). */
  email: z
    .string()
    .trim()
    .refine((value) => value === '' || z.email().safeParse(value).success, errors.emailInvalid),
  phone: optionalPhone,
  rating,
  text,
});

export type EditTestimonialFormValues = z.infer<typeof editTestimonialFormSchema>;
