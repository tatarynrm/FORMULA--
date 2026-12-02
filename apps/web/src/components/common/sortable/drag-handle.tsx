'use client';

import { GripVertical } from 'lucide-react';

import { format } from '@/lib/format';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

import { useSortableItem } from './sortable-item-context';

interface DragHandleProps {
  /** Назва елемента, коли вона відрізняється від тієї, що список отримав із `getLabel`. */
  label?: string;
  className?: string;
}

const LOOK =
  'text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors';

/**
 * Ручка, що починає перетягування: лише вона реагує на вказівник, тож посилання, кнопки
 * й текст усередині рядка працюють як раніше. Справжня кнопка, тож її можна взяти і з клавіатури
 * (Пробіл, стрілки, Пробіл або Esc). Поза sortable-елементом (у піднятій копії) це лише картинка;
 * у списку з одного елемента її взагалі не видно.
 */
export function DragHandle({ label, className }: DragHandleProps) {
  const item = useSortableItem();

  if (!item) {
    return (
      <span aria-hidden className={cn(LOOK, className)}>
        <GripVertical className="size-5" />
      </span>
    );
  }

  const { label: itemLabel, attributes, listeners, setActivator, disabled, canReorder } = item;

  // У списку з одного елемента нічого перевпорядковувати, тож ручки немає.
  if (!canReorder) return null;

  const name = format(t.adminContent.sortable.handleLabel, { title: label ?? itemLabel });

  return (
    <button
      type="button"
      ref={setActivator}
      {...attributes}
      {...listeners}
      aria-label={name}
      title={name}
      className={cn(
        LOOK,
        // `touch-none` не дає сторінці прокручуватись, поки палець тягне ручку.
        'hover:bg-accent hover:text-foreground focus-visible:ring-ring cursor-grab touch-none outline-none focus-visible:ring-3 active:cursor-grabbing',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <GripVertical className="size-5" aria-hidden />
    </button>
  );
}
