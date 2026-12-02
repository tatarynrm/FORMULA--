/** Елемент списку: звичайний текст або жирний вступний термін з поясненням. */
export type PolicyItem = string | { readonly term: string; readonly text: string };

export interface PolicySectionData {
  /** URL-безпечний slug (латиниця, kebab-case): використовується як якір і в `aria-labelledby`. */
  readonly id: string;
  readonly title: string;
  /** Абзаци перед списком. */
  readonly paragraphs?: readonly string[];
  readonly items?: readonly PolicyItem[];
  /** Абзаци після списку. */
  readonly closing?: readonly string[];
}

export interface PolicyTocItem {
  readonly id: string;
  readonly title: string;
}
