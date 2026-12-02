'use client';

import type { DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core';
import { createContext, useContext } from 'react';

/** Що потрібно `DragHandle` від sortable-елемента, у якому вона стоїть. */
export interface SortableItemContextValue {
  /** Назва елемента: нею називається ручка для скрінрідерів. */
  label: string;
  attributes: DraggableAttributes;
  listeners: DraggableSyntheticListeners;
  setActivator: (element: HTMLElement | null) => void;
  /** Список заблоковано (наприклад, поки зберігається новий порядок). */
  disabled: boolean;
  /** У списку більше одного елемента; з одним нема що перевпорядковувати. */
  canReorder: boolean;
}

export const SortableItemContext = createContext<SortableItemContextValue | null>(null);

/** Sortable-елемент навколо викликача, або `null` поза ним (у копії, що йде за вказівником). */
export function useSortableItem(): SortableItemContextValue | null {
  return useContext(SortableItemContext);
}
