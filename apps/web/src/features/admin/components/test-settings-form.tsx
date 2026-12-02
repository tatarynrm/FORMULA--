'use client';

import { TESTS, type TestCollection, type TestKind } from '@formula/shared';
import { useId } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { t } from '@/locales';

import type { TestSettingsDraft, ValidationProblem } from '../types';
import { TEST_TEXT_LIMITS } from '../utils/test-settings';
import { AdminTextarea } from './admin-textarea';
import { ClassificationFields } from './classification-fields';
import { Field, FieldError, FieldHint } from './field';
import { SectionCard } from './section-card';
import { TimeLimitFields } from './time-limit-fields';

interface TestSettingsFormProps {
  kind: TestKind;
  collection: Exclude<TestCollection, 'subtopic'>;
  settings: TestSettingsDraft;
  onChange: (changes: Partial<TestSettingsDraft>) => void;
  /** Проблеми полів налаштувань показуються під відповідними полями. */
  problems: ValidationProblem[];
  /** id елемента, щоб підказка могла прокрутити до форми. */
  id: string;
}

/**
 * Назва, опис, загальний час і категорія / рік / спеціальність тесту бази, буклета чи AMPS.
 * Вид (з варіантами чи ситуаційний) задається при створенні, тут лише показується.
 */
export function TestSettingsForm({
  kind,
  collection,
  settings,
  onChange,
  problems,
  id: sectionId,
}: TestSettingsFormProps) {
  const copy = t.adminContent.testEditor;
  const id = useId();
  const titleProblem = problems.find((problem) => problem.id === 'title');
  const timeProblem = problems.find((problem) => problem.id === 'time-limit');

  return (
    <SectionCard id={sectionId} title={copy.settings.title} className="scroll-mt-6" tabIndex={-1}>
      <p className="text-body-sm text-text-secondary">
        <span className="text-foreground font-semibold">{copy.kindLabel}: </span>
        {t.adminContent.tests.kinds[kind]}. {copy.kindFixed}
      </p>

      <Field>
        <Label htmlFor={`${id}-title`}>{copy.settings.name}</Label>
        <Input
          id={`${id}-title`}
          value={settings.title}
          maxLength={TESTS.TITLE_MAX_LENGTH}
          autoComplete="off"
          aria-invalid={Boolean(titleProblem)}
          aria-describedby={titleProblem ? `${id}-title-error` : undefined}
          onChange={(event) => onChange({ title: event.target.value })}
        />
        {titleProblem ? (
          <FieldError id={`${id}-title-error`}>{titleProblem.message}</FieldError>
        ) : null}
      </Field>

      <Field>
        <Label htmlFor={`${id}-description`}>
          {copy.settings.description}
          <span className="text-muted-foreground font-normal">
            ({t.adminContent.common.optional})
          </span>
        </Label>
        <AdminTextarea
          id={`${id}-description`}
          value={settings.description}
          maxLength={TEST_TEXT_LIMITS.description}
          aria-describedby={`${id}-description-hint`}
          onChange={(event) => onChange({ description: event.target.value })}
        />
        <FieldHint id={`${id}-description-hint`}>{copy.settings.descriptionHint}</FieldHint>
      </Field>

      <TimeLimitFields settings={settings} onChange={onChange} problem={timeProblem} />

      <ClassificationFields collection={collection} value={settings} onChange={onChange} />
    </SectionCard>
  );
}
