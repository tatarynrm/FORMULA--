import type { ListedCollection, SubtopicTab, TestFilterField } from './types';

export const LISTED_COLLECTIONS = [
  'base',
  'booklet',
  'amps',
] as const satisfies readonly ListedCollection[];

export const SUBTOPIC_TABS = [
  'materials',
  'tests',
  'additional',
] as const satisfies readonly SubtopicTab[];

/** Фільтри, які пропонує кожен список. Бази: предмет (категорія) -> тема. */
export const COLLECTION_FILTERS: Record<ListedCollection, readonly TestFilterField[]> = {
  base: ['category', 'topic'],
  booklet: ['category', 'year', 'specialty', 'day'],
  amps: ['category', 'year', 'specialty', 'day'],
};

/** Якщо категорій не більше за це число, показуємо їх вкладками, якщо більше, то випадним списком. */
export const MAX_CATEGORY_TABS = 4;

export const SEARCH_DEBOUNCE_MS = 300;

/** Письмова (ситуаційна) відповідь зберігається через стільки після того, як студент перестав друкувати. */
export const TEXT_SAVE_DEBOUNCE_MS = 800;

/** Коли лишається стільки секунд, таймер червоніє й про це оголошується. */
export const TIMER_WARNING_SECONDS = 60;

/** У тесті з більшою кількістю питань біля навігатора з'являється поле "перейти до питання". */
export const JUMP_FIELD_MIN_QUESTIONS = 12;
