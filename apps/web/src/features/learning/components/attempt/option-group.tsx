'use client';

import type { AnswerFeedback, StudentQuestion } from '@formula/shared';
import { type KeyboardEvent, useRef } from 'react';

import { t } from '@/locales';

import { ExplanationBlock } from './explanation-block';
import { type OptionVisualState, OptionButton } from './option-item';

interface OptionGroupProps {
  question: StudentQuestion;
  /** Id елемента, що називає групу (текст питання). */
  labelId: string;
  /** Id підказки, яка каже, чи можна обрати один варіант, чи кілька. */
  hintId: string;
  selected: readonly string[];
  /** Режим пояснень: виставляється, коли відповідь остаточна; тоді правильні й неправильні варіанти позначаються. */
  feedback: AnswerFeedback | null;
  /** Відповідь надсилається, тож варіанти чекають. */
  busy: boolean;
  onToggle: (optionId: string) => void;
}

/**
 * Варіанти одного питання: radio-кнопки, коли правильна одна відповідь, чекбокси, коли кілька.
 * Це навмисно кнопки із семантикою radio/checkbox: у режимі пояснень клік це остаточна
 * відповідь, тому стрілки лише рухають фокус, а обирає Space або Enter.
 */
export function OptionGroup({
  question,
  labelId,
  hintId,
  selected,
  feedback,
  busy,
  onToggle,
}: OptionGroupProps) {
  const copy = t.learning.attempt.feedback;
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const multiple = question.multiple;
  const locked = feedback !== null || busy;

  const checkedIndex = question.options.findIndex((option) => selected.includes(option.id));
  const tabbableIndex = checkedIndex === -1 ? 0 : checkedIndex;

  function visualState(optionId: string): OptionVisualState {
    if (feedback) {
      if (feedback.correctOptionIds.includes(optionId)) return 'correct';
      return selected.includes(optionId) ? 'wrong' : 'default';
    }
    return selected.includes(optionId) ? 'selected' : 'default';
  }

  function screenReaderText(optionId: string): string | undefined {
    if (!feedback) return undefined;
    const parts: string[] = [];
    if (feedback.correctOptionIds.includes(optionId)) parts.push(copy.right);
    if (selected.includes(optionId)) parts.push(copy.yours);
    return parts.length > 0 ? parts.join('. ') : undefined;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (multiple) return;

    const count = question.options.length;
    const current = refs.current.findIndex((element) => element === document.activeElement);
    let next: number;

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        next = (current + 1) % count;
        break;
      case 'ArrowUp':
      case 'ArrowLeft':
        next = (current - 1 + count) % count;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = count - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    refs.current[next]?.focus();
  }

  return (
    <div
      role={multiple ? 'group' : 'radiogroup'}
      aria-labelledby={labelId}
      aria-describedby={hintId}
      aria-busy={busy}
      onKeyDown={handleKeyDown}
      className="flex flex-col gap-3"
    >
      {question.options.map((option, index) => (
        <div key={option.id} className="flex flex-col gap-2">
          <OptionButton
            buttonRef={(element) => {
              refs.current[index] = element;
            }}
            role={multiple ? 'checkbox' : 'radio'}
            checked={selected.includes(option.id)}
            locked={locked}
            tabbable={multiple || index === tabbableIndex}
            onSelect={() => onToggle(option.id)}
            letter={option.letter}
            body={option.body}
            imageFileId={option.imageFileId}
            state={visualState(option.id)}
            srText={screenReaderText(option.id)}
          />
          {feedback?.optionExplanations[option.id] ? (
            <ExplanationBlock text={feedback.optionExplanations[option.id] ?? ''} />
          ) : null}
        </div>
      ))}
    </div>
  );
}
