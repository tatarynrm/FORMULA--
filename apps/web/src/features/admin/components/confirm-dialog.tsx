'use client';

import { useId, useState } from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { format } from '@/lib/format';
import { t } from '@/locales';

/**
 * Для дій, які не скасувати: людина має ввести цей текст (ім'я, email), перш ніж
 * кнопка запрацює, щоб невдалий клік нічого не видалив.
 */
export interface RequiredText {
  /** Що треба ввести. */
  value: string;
  /** What it is, in the sentence "Введіть {kind}": for example "назву" or "пошту студента". */
  kind: string;
}

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  /** Виконується, коли адмін підтверджує. Діалог закривається одразу; збій сторінка показує сама. */
  onConfirm: () => void;
  /** Спершу попросити ввести цей текст; кнопка підтвердження вимкнена, доки він не збігся. */
  requireText?: RequiredText;
}

/** Trimmed, spaces collapsed, case ignored: «  Біологія » matches «біологія». */
function normalize(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Поле вводу діалогу. Воно всередині вмісту діалогу, тому при кожному відкритті порожнє. */
function TypedConfirmation({
  required,
  onMatch,
}: {
  required: RequiredText;
  onMatch: (matches: boolean) => void;
}) {
  const copy = t.adminContent.common.typeToConfirm;
  const inputId = useId();
  const [typed, setTyped] = useState('');

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-body-sm text-foreground">
        {format(copy.prompt, { kind: required.kind })}
      </label>
      <p
        className="bg-surface-soft border-border text-body-md text-foreground rounded-2xl border px-4 py-2 font-semibold break-words select-all"
        data-testid="required-text"
      >
        {required.value}
      </p>
      <Input
        id={inputId}
        value={typed}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder={copy.placeholder}
        onChange={(event) => {
          setTyped(event.target.value);
          onMatch(normalize(event.target.value) === normalize(required.value));
        }}
      />
    </div>
  );
}

/**
 * Модалка «Ви впевнені?» для руйнівних дій (видалення контенту, завершення перевірки). З
 * `requireText` адмін ще має ввести ім'я чи email, перш ніж підтвердити.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  requireText,
}: ConfirmDialogProps) {
  const [matches, setMatches] = useState(false);
  const blocked = Boolean(requireText) && !matches;

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        // Нове відкриття починається з порожнього поля, тож і «не підтверджено».
        if (!next) setMatches(false);
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {requireText ? <TypedConfirmation required={requireText} onMatch={setMatches} /> : null}
        <AlertDialogFooter>
          <AlertDialogCancel>{t.adminContent.common.cancel}</AlertDialogCancel>
          <AlertDialogAction
            disabled={blocked}
            onClick={(event) => {
              if (blocked) {
                event.preventDefault();
                return;
              }
              onConfirm();
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
