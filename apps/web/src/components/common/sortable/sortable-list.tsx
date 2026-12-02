'use client';

import {
  type Announcements,
  type CollisionDescriptor,
  type CollisionDetection,
  closestCenter,
  defaultDropAnimationSideEffects,
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DropAnimation,
  type DropAnimationSideEffects,
  KeyboardSensor,
  type Modifier,
  PointerSensor,
  type PointerSensorOptions,
  TouchSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { format } from '@/lib/format';
import { sortByIds } from '@/lib/sort-by-ids';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

import { SortableItemContext } from './sortable-item-context';

// Анімація перетягування в JS не може використати `var(--motion-ease)`, тож тут повторено токени сайту
// `--motion-ease` і `--motion-duration-sm` (див. globals.css). Тримай їх синхронними.
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
const SHIFT_MS = 250;
const DROP_MS = 220;

/** Наскільки має зсунутись вказівник, щоб натискання на ручку стало перетягуванням, а клік лишився кліком. */
const POINTER_DISTANCE = 4;
/** Палець має стільки полежати на ручці, перш ніж елемент підніметься, щоб дотик чи змах нічого не робили. */
const TOUCH_DELAY_MS = 150;
const TOUCH_TOLERANCE = 6;

/**
 * Pointer sensor для миші чи пера. Палець лишено touch sensor, який чекає на
 * коротке утримання: дотик чи змах по ручці не має випадково піднімати елемент.
 */
class MousePenSensor extends PointerSensor {
  static override activators: typeof PointerSensor.activators = [
    {
      eventName: 'onPointerDown',
      handler: (
        { nativeEvent: event }: ReactPointerEvent,
        { onActivation }: PointerSensorOptions,
      ) => {
        if (!event.isPrimary || event.button !== 0 || event.pointerType === 'touch') return false;
        onActivation?.({ event });
        return true;
      },
    },
  ];
}

/** Оригінал лишається схованим, поки піднята копія осідає на місце, а тоді перебирає на себе. */
const hideOriginal = defaultDropAnimationSideEffects({ styles: { active: { opacity: '0' } } });

/** Ховає оригінал і дає піднятій копії прибрати тінь і зменшитись, поки вона приземляється. */
const settle: DropAnimationSideEffects = (parameters) => {
  const restoreOriginal = hideOriginal(parameters);
  const copy = parameters.dragOverlay.node.firstElementChild;

  if (copy instanceof HTMLElement) {
    const { boxShadow, scale } = getComputedStyle(copy);
    copy.animate(
      [
        { boxShadow, scale },
        { boxShadow: 'none', scale: '1' },
      ],
      { duration: DROP_MS, easing: EASING, fill: 'forwards' },
    );
  }

  return restoreOriginal;
};

const DROP_ANIMATION: DropAnimation = { duration: DROP_MS, easing: EASING, sideEffects: settle };

/** Рядки рухаються лише вгору й вниз; зсув піднятого рядка вбік виглядав би недбало. */
const lockHorizontal: Modifier = ({ transform }) => ({ ...transform, x: 0 });
const ROW_MODIFIERS: Modifier[] = [lockHorizontal];

/**
 * Рядки: ціль це рядок, над яким вказівник (або найближчий по вертикалі), незалежно від
 * висоти рядків. Високий рядок із вкладеними рядками не повинен вимагати, щоб вказівник доходив
 * до його середини. Далі від списку, ніж власна висота піднятого рядка, вказівник уже не для цього
 * списку (він над іншим), тож нічого не обирається, а скидання там нічого не змінює. Без
 * вказівника (клавіатура) вирішує центр самого піднятого рядка.
 */
const rowUnderPointer: CollisionDetection = (args) => {
  const { pointerCoordinates, droppableContainers, droppableRects, collisionRect } = args;
  if (!pointerCoordinates) return closestCenter(args);

  const rows = droppableContainers.flatMap((container) => {
    const rect = droppableRects.get(container.id);
    return rect ? [{ container, rect }] : [];
  });
  if (rows.length === 0) return [];

  const { y } = pointerCoordinates;
  const top = Math.min(...rows.map(({ rect }) => rect.top)) - collisionRect.height;
  const bottom = Math.max(...rows.map(({ rect }) => rect.bottom)) + collisionRect.height;
  if (y < top || y > bottom) return [];

  const collisions: CollisionDescriptor[] = rows.map(({ container, rect }) => ({
    id: container.id,
    data: {
      droppableContainer: container,
      value: y < rect.top ? rect.top - y : y > rect.bottom ? y - rect.bottom : 0,
    },
  }));
  return collisions.sort((left, right) => left.data.value - right.data.value);
};

interface SortableItemProps {
  id: string;
  label: string;
  /** Видно користувачу: список вимкнено. */
  disabled: boolean;
  /** Нове перетягування почати не можна (список вимкнено або ще зберігається скидання). */
  locked: boolean;
  canReorder: boolean;
  reducedMotion: boolean;
  as: 'div' | 'li';
  children: ReactNode;
}

/** Один елемент списку: слідує за перетягуванням (плавне зміщення) і ділить ручку зі своїм вмістом. */
function SortableItem({
  id,
  label,
  disabled,
  locked,
  canReorder,
  reducedMotion,
  as: Tag,
  children,
}: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef: setActivator,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id,
    disabled: locked,
    transition: reducedMotion ? null : { duration: SHIFT_MS, easing: EASING },
    attributes: { roleDescription: t.adminContent.sortable.roleDescription },
  });

  const handle = useMemo(
    () => ({ label, attributes, listeners, setActivator, disabled, canReorder }),
    [label, attributes, listeners, setActivator, disabled, canReorder],
  );

  return (
    <SortableItemContext.Provider value={handle}>
      <Tag
        ref={setNodeRef}
        style={{ transform: CSS.Transform.toString(transform), transition }}
        // Елемент, який тягнуть, лишається в списку як притемнена заглушка.
        className={cn('relative', isDragging && 'opacity-40')}
      >
        {children}
      </Tag>
    </SortableItemContext.Provider>
  );
}

interface LiftedCopyProps {
  reducedMotion: boolean;
  className?: string;
  children: ReactNode;
}

/** Копія, що йде за вказівником: піднімається (тінь, трохи більша) за короткий момент. */
function LiftedCopy({ reducedMotion, className, children }: LiftedCopyProps) {
  const [lifted, setLifted] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setLifted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div
      className={cn(
        // Вона лише йде за вказівником, тож hover-кольори рядка під нею не спалахують.
        'pointer-events-none',
        reducedMotion
          ? 'shadow-(--shadow-lift)'
          : 'transition-[scale,box-shadow] duration-(--motion-duration-sm) ease-(--motion-ease)',
        !reducedMotion && (lifted ? 'scale-102 shadow-(--shadow-lift)' : 'shadow-none'),
        className,
      )}
    >
      {children}
    </div>
  );
}

interface SortableListProps<T extends { id: string }> {
  items: readonly T[];
  /**
   * Викликається після скидання, що змінило порядок, з id УСІХ елементів у новому порядку. Поверни
   * запит: список одразу показує новий порядок і ігнорує нові перетягування, доки запит не завершиться,
   * тоді показує те, що в `items` (новий порядок, або старий, якщо запит не вдався).
   */
  onReorder: (ids: string[]) => Promise<unknown>;
  /** Назва елемента: називає його ручку й озвучується в оголошеннях скрінрідера. */
  getLabel: (item: T) => string;
  /**
   * Вміст елемента. Поклади в нього `<DragHandle />`. `overlay` дорівнює true для копії, що
   * йде за вказівником: вона має бути компактною (наприклад, без вкладених списків).
   */
  renderItem: (item: T, state: { overlay: boolean }) => ReactNode;
  /** `list`: рядки в колонку. `grid`: картки, що рухаються ще й убік. */
  layout?: 'list' | 'grid';
  /** Блокує перетягування й притемнює ручки. */
  disabled?: boolean;
  /** `ul` рендерить елементи як `li`. */
  as?: 'div' | 'ul';
  className?: string;
  /** Класи піднятої копії, здебільшого радіус кутів елементів, щоб тінь йшла за ним. */
  overlayClassName?: string;
  'aria-label'?: string;
}

/**
 * Список, елементи якого переставляються перетягуванням (dnd-kit): ручка на кожному елементі, піднята копія
 * з глибокою тінню, притемнена заглушка, решта плавно розсуваються, сторінка прокручується біля
 * країв. Працює з мишею, дотиком (коротке утримання) й клавіатурою (Пробіл, стрілки, Пробіл, Esc),
 * з українськими оголошеннями для скрінрідерів. Рух вимикається для `prefers-reduced-motion`.
 * Елементи рухаються лише всередині свого списку.
 */
export function SortableList<T extends { id: string }>({
  items,
  onReorder,
  getLabel,
  renderItem,
  layout = 'list',
  disabled = false,
  as = 'div',
  className,
  overlayClassName,
  'aria-label': ariaLabel,
}: SortableListProps<T>) {
  const copy = t.adminContent.sortable;
  const contextId = useId();
  const reducedMotion = useReducedMotion();
  const [activeId, setActiveId] = useState<string | null>(null);
  // Порядок, який щойно скинули, поки його запит не завершився; список показує його одразу, тож
  // піднята копія сідає на кінцеве місце, а не летить назад на старе.
  const [droppedIds, setDroppedIds] = useState<string[] | null>(null);
  // Елемент, над яким востаннє оголошували перетягування; старт теж рахується, щоб «підняв» не заглушилось.
  const announcedOver = useRef<UniqueIdentifier | null>(null);
  const Container = as;

  const sensors = useSensors(
    // Слухачі лише на ручці, тож натискання деінде ніколи не починає перетягування.
    useSensor(MousePenSensor, { activationConstraint: { distance: POINTER_DISTANCE } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: TOUCH_DELAY_MS, tolerance: TOUCH_TOLERANCE },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const shown = useMemo(
    () => (droppedIds ? sortByIds(items, droppedIds) : items),
    [items, droppedIds],
  );
  const ids = useMemo(() => shown.map((item) => item.id), [shown]);
  const activeItem = activeId === null ? undefined : shown.find((item) => item.id === activeId);
  const locked = disabled || droppedIds !== null;

  // Під час перетягування вказівник може бути де завгодно на сторінці, тож стиснута рука слідує за ним.
  useEffect(() => {
    if (activeId === null) return;

    const style = document.createElement('style');
    style.textContent = '* { cursor: grabbing !important; }';
    document.head.append(style);
    return () => style.remove();
  }, [activeId]);

  const announcements = useMemo<Announcements>(() => {
    const total = shown.length;
    const titleOf = (id: UniqueIdentifier) => {
      const item = shown.find((candidate) => candidate.id === String(id));
      return item ? getLabel(item) : '';
    };
    const positionOf = (id: UniqueIdentifier) => ids.indexOf(String(id)) + 1;

    return {
      onDragStart: ({ active }) => {
        announcedOver.current = active.id;
        return format(copy.picked, {
          title: titleOf(active.id),
          position: positionOf(active.id),
          total,
        });
      },
      onDragOver: ({ active, over }) => {
        if (!over || over.id === announcedOver.current) return undefined;

        announcedOver.current = over.id;
        return format(copy.moved, {
          title: titleOf(active.id),
          position: positionOf(over.id),
          total,
        });
      },
      onDragEnd: ({ active, over }) =>
        over
          ? format(active.id === over.id ? copy.droppedSame : copy.dropped, {
              title: titleOf(active.id),
              position: positionOf(over.id),
              total,
            })
          : format(copy.cancelled, {
              title: titleOf(active.id),
              position: positionOf(active.id),
              total,
            }),
      onDragCancel: ({ active }) =>
        format(copy.cancelled, {
          title: titleOf(active.id),
          position: positionOf(active.id),
          total,
        }),
    };
  }, [shown, ids, getLabel, copy]);

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    if (!over || active.id === over.id) return;

    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from === -1 || to === -1) return;

    const next = arrayMove(ids, from, to);
    setDroppedIds(next);

    let request: Promise<unknown>;
    try {
      request = onReorder(next);
    } catch {
      request = Promise.resolve();
    }
    void request.catch(() => undefined).finally(() => setDroppedIds(null));
  }

  return (
    <DndContext
      id={contextId}
      sensors={sensors}
      collisionDetection={layout === 'grid' ? closestCenter : rowUnderPointer}
      modifiers={layout === 'list' ? ROW_MODIFIERS : undefined}
      accessibility={{ announcements, screenReaderInstructions: { draggable: copy.instructions } }}
      onDragStart={({ active }) => setActiveId(String(active.id))}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <SortableContext
        items={ids}
        strategy={layout === 'grid' ? rectSortingStrategy : verticalListSortingStrategy}
        disabled={locked}
      >
        <Container className={className} aria-label={ariaLabel}>
          {shown.map((item) => (
            <SortableItem
              key={item.id}
              id={item.id}
              label={getLabel(item)}
              disabled={disabled}
              locked={locked}
              canReorder={shown.length > 1}
              reducedMotion={reducedMotion}
              as={as === 'ul' ? 'li' : 'div'}
            >
              {renderItem(item, { overlay: false })}
            </SortableItem>
          ))}
        </Container>
      </SortableContext>

      <DragOverlay dropAnimation={reducedMotion ? null : DROP_ANIMATION}>
        {activeItem ? (
          <LiftedCopy reducedMotion={reducedMotion} className={overlayClassName}>
            {renderItem(activeItem, { overlay: true })}
          </LiftedCopy>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
