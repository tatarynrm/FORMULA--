'use client';

import { EXAM_DAY_MAX, TOPIC_MAX_LENGTH, type TestCollection } from '@formula/shared';
import Link from 'next/link';
import { useId, useMemo } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDictionary } from '@/features/study/hooks/use-study';
import { format } from '@/lib/format';
import { t } from '@/locales';

import { useAdminTests } from '../hooks/use-admin-tests';
import { Field, FieldHint } from './field';

/** How a base, booklet or AMPS test is filed; every value is the text of the form ('' = none). */
export interface Classification {
  category: string;
  year: string;
  specialty: string;
  topic: string;
  examDay: string;
}

const SELECT_CLASS =
  'border-input bg-surface-raised text-body-md text-foreground focus-visible:ring-ring/50 focus-visible:border-ring h-12 w-full rounded-full border px-4 outline-none focus-visible:ring-[3px]';

interface SelectFieldProps {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}

function SelectField({ label, value, options, onChange }: SelectFieldProps) {
  const id = useId();
  // A value that left the list since the test was saved must not silently disappear.
  const known = value === '' || options.some((option) => option.value === value);

  return (
    <Field>
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={SELECT_CLASS}
      >
        <option value="">{t.adminContent.catalogs.noValue}</option>
        {known ? null : <option value={value}>{value}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** Bases: subject and topic. Booklets and AMPS: category, year, specialty and day. */
export function ClassificationFields({
  collection,
  value,
  onChange,
}: {
  collection: Exclude<TestCollection, 'subtopic'>;
  value: Classification;
  onChange: (changes: Partial<Classification>) => void;
}) {
  const copy = t.adminContent.catalogs;
  const id = useId();
  const { byKind } = useDictionary();
  const isBase = collection === 'base';
  const { data: tests } = useAdminTests(collection);
  const topics = useMemo(
    () =>
      [
        ...new Set(
          (tests ?? [])
            .filter((test) => !value.category || test.category === value.category)
            .flatMap((test) => (test.topic ? [test.topic] : [])),
        ),
      ].sort((a, b) => a.localeCompare(b, 'uk')),
    [tests, value.category],
  );

  const fromDictionary = (kind: keyof typeof byKind) =>
    byKind[kind].map((entry) => ({ value: entry.value, label: entry.value }));

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label={isBase ? copy.subject : copy.category}
          value={value.category}
          options={fromDictionary(isBase ? 'base_subject' : 'category')}
          onChange={(category) => onChange({ category })}
        />
        {isBase ? (
          <Field>
            <Label htmlFor={`${id}-topic`}>{copy.topic}</Label>
            <Input
              id={`${id}-topic`}
              list={`${id}-topics`}
              value={value.topic}
              maxLength={TOPIC_MAX_LENGTH}
              placeholder={copy.topicPlaceholder}
              autoComplete="off"
              onChange={(event) => onChange({ topic: event.target.value })}
            />
            <datalist id={`${id}-topics`}>
              {topics.map((topic) => (
                <option key={topic} value={topic} />
              ))}
            </datalist>
          </Field>
        ) : (
          <>
            <SelectField
              label={copy.year}
              value={value.year}
              options={fromDictionary('year')}
              onChange={(year) => onChange({ year })}
            />
            <SelectField
              label={copy.specialty}
              value={value.specialty}
              options={fromDictionary('specialty')}
              onChange={(specialty) => onChange({ specialty })}
            />
            <SelectField
              label={copy.day}
              value={value.examDay}
              options={Array.from({ length: Math.min(3, EXAM_DAY_MAX) }, (_, index) => ({
                value: String(index + 1),
                label: format(copy.dayValue, { n: index + 1 }),
              }))}
              onChange={(examDay) => onChange({ examDay })}
            />
          </>
        )}
      </div>
      <FieldHint>
        {copy.formHint}{' '}
        <Link href="/admin/catalogs" className="text-primary font-semibold hover:underline">
          {copy.title}
        </Link>
      </FieldHint>
    </div>
  );
}
