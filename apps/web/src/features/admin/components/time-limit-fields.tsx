'use client';

import { useId } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { t } from '@/locales';

import type { TestSettingsDraft, ValidationProblem } from '../types';
import { Field, FieldError } from './field';

interface TimeLimitFieldsProps {
  settings: TestSettingsDraft;
  onChange: (changes: Partial<TestSettingsDraft>) => void;
  /** Проблема форми "time-limit", показується під полем хвилин. */
  problem?: ValidationProblem | undefined;
}

/**
 * Необов'язковий загальний час на весь тест: перемикач і, коли він увімкнений, хвилини. Студент
 * може погодитись на цей час або проходити тест без ліміту (це його вибір на старті).
 */
export function TimeLimitFields({ settings, onChange, problem }: TimeLimitFieldsProps) {
  const copy = t.adminContent.testEditor.settings;
  const id = useId();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <Switch
          id={`${id}-limit`}
          checked={settings.timeLimitEnabled}
          aria-describedby={`${id}-limit-hint`}
          className="mt-0.5"
          onCheckedChange={(timeLimitEnabled) =>
            onChange({
              timeLimitEnabled,
              // Розумне початкове значення замість порожнього поля.
              ...(timeLimitEnabled && settings.timeLimitMinutes.trim() === ''
                ? { timeLimitMinutes: '30' }
                : {}),
            })
          }
        />
        <div className="flex min-w-0 flex-col gap-1">
          <Label htmlFor={`${id}-limit`}>{copy.timeLimit}</Label>
          <p id={`${id}-limit-hint`} className="text-body-xs text-muted-foreground">
            {copy.timeLimitHint}
          </p>
        </div>
      </div>

      {settings.timeLimitEnabled ? (
        <Field className="max-w-60">
          <Label htmlFor={`${id}-minutes`}>{copy.timeLimitMinutes}</Label>
          <Input
            id={`${id}-minutes`}
            inputMode="decimal"
            value={settings.timeLimitMinutes}
            maxLength={8}
            autoComplete="off"
            aria-invalid={Boolean(problem)}
            aria-describedby={problem ? `${id}-minutes-error` : undefined}
            onChange={(event) => onChange({ timeLimitMinutes: event.target.value })}
          />
          {problem ? <FieldError id={`${id}-minutes-error`}>{problem.message}</FieldError> : null}
        </Field>
      ) : null}
    </div>
  );
}
