'use client';

import type { TestFilterOptions } from '@formula/shared';
import { useId } from 'react';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { format } from '@/lib/format';
import { t } from '@/locales';

import { COLLECTION_FILTERS } from '../../constants';
import type { ListedCollection, TestFilterField, TestFilterValues } from '../../types';

const ALL = '__all__';

interface FilterOption {
  value: string;
  label: string;
}

interface FilterFieldProps {
  id: string;
  label: string;
  value: string | undefined;
  options: readonly FilterOption[];
  onChange: (value: string | undefined) => void;
}

/** Випадайка-пігулка з підписом і пунктом "усі" (Figma "filter"). */
function FilterField({ id, label, value, options, onChange }: FilterFieldProps) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <label htmlFor={id} className="text-body-md text-input-placeholder">
        {label}
      </label>
      <Select
        value={value ?? ALL}
        onValueChange={(next) => onChange(next === ALL ? undefined : next)}
      >
        <SelectTrigger
          id={id}
          className="bg-surface-raised border-input text-body-md text-input-placeholder w-full rounded-full px-4 shadow-none data-[size=default]:h-12"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t.learning.collections.filters.all}</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

interface TestFiltersProps {
  collection: ListedCollection;
  options: TestFilterOptions | undefined;
  values: TestFilterValues;
  onChange: (values: TestFilterValues) => void;
}

const asOptions = (values: readonly string[]): FilterOption[] =>
  values.map((value) => ({ value, label: value }));

const toNumber = (value: string | undefined) => (value === undefined ? undefined : Number(value));

/**
 * Фільтри списку тестів, зібрані зі значень, які справді є в опублікованих тестах. Бази: предмет,
 * потім його тема. Буклети й AMPS: категорія, рік, спеціальність і день.
 */
export function TestFilters({ collection, options, values, onChange }: TestFiltersProps) {
  const copy = t.learning.collections.filters;
  const idPrefix = useId();

  if (!options) return null;

  const definitions: Record<
    TestFilterField,
    { label: string; value: string | undefined; options: FilterOption[]; set: (v?: string) => void }
  > = {
    category: {
      label: collection === 'base' ? copy.subject : copy.category,
      value: values.category,
      options: asOptions(options.categories),
      // Тема належить своєму предмету, тому зі зміною предмета вона не переживає.
      set: (category) =>
        onChange({ ...values, category, ...(collection === 'base' ? { topic: undefined } : {}) }),
    },
    topic: {
      label: copy.topic,
      value: values.topic,
      options: asOptions(options.topics),
      set: (topic) => onChange({ ...values, topic }),
    },
    year: {
      label: copy.year,
      value: values.year === undefined ? undefined : String(values.year),
      options: asOptions(options.years.map(String)),
      set: (year) => onChange({ ...values, year: toNumber(year) }),
    },
    specialty: {
      label: copy.specialty,
      value: values.specialty,
      options: asOptions(options.specialties),
      set: (specialty) => onChange({ ...values, specialty }),
    },
    day: {
      label: copy.day,
      value: values.day === undefined ? undefined : String(values.day),
      options: options.days.map((day) => ({
        value: String(day),
        label: format(copy.dayValue, { n: day }),
      })),
      set: (day) => onChange({ ...values, day: toNumber(day) }),
    },
  };

  const fields = COLLECTION_FILTERS[collection].filter(
    (field) => definitions[field].options.length > 0,
  );
  if (fields.length === 0) return null;

  return (
    <div role="group" aria-label={copy.label} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {fields.map((field) => (
        <FilterField
          key={field}
          id={`${idPrefix}-${field}`}
          label={definitions[field].label}
          value={definitions[field].value}
          options={definitions[field].options}
          onChange={definitions[field].set}
        />
      ))}
    </div>
  );
}
