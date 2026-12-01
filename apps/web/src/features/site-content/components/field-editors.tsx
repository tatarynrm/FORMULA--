'use client';

import {
  SITE_LINK_MAX_LENGTH,
  type SiteField,
  type SiteListField,
  type SiteStringsField,
} from '@formula/shared';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { type ReactNode, useId } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AdminTextarea } from '@/features/admin/components/admin-textarea';
import { Field, FieldError, FieldHint } from '@/features/admin/components/field';
import { format } from '@/lib/format';
import { t } from '@/locales';

type Values = Record<string, unknown>;
/** Validation messages by the dot path of the field inside the section. */
export type ErrorMap = ReadonlyMap<string, string>;

interface TextControlProps {
  label: string;
  value: string;
  max: number;
  multiline?: boolean;
  optional?: boolean;
  hint?: string;
  error?: string;
  inputMode?: 'url';
  onChange: (value: string) => void;
}

function TextControl({
  label,
  value,
  max,
  multiline,
  optional,
  hint,
  error,
  inputMode,
  onChange,
}: TextControlProps) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-error` : '']
    .filter(Boolean)
    .join(' ');
  const shared = {
    id,
    value,
    maxLength: max,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy || undefined,
  };

  return (
    <Field>
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={id}>
          {label}
          {optional ? (
            <span className="text-muted-foreground font-normal">({t.siteContent.optional})</span>
          ) : null}
        </Label>
        <span className="text-body-xs text-muted-foreground shrink-0 tabular-nums" aria-hidden>
          {value.length}/{max}
        </span>
      </div>
      {multiline ? (
        <AdminTextarea {...shared} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <Input
          {...shared}
          inputMode={inputMode}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {hint ? <FieldHint id={`${id}-hint`}>{hint}</FieldHint> : null}
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </Field>
  );
}

/** Up, down and delete for one entry of a list. */
function ItemActions({
  itemLabel,
  index,
  count,
  fixed,
  canRemove,
  onMove,
  onRemove,
}: {
  itemLabel: string;
  index: number;
  count: number;
  /** The number of entries is set by the design: they can be reordered, not removed. */
  fixed: boolean;
  canRemove: boolean;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const copy = t.siteContent;
  const names = { item: itemLabel.toLowerCase(), number: index + 1 };

  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={format(copy.moveUp, names)}
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
      >
        <ArrowUp />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={format(copy.moveDown, names)}
        disabled={index === count - 1}
        onClick={() => onMove(index + 1)}
      >
        <ArrowDown />
      </Button>
      {fixed ? null : (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={format(copy.removeItem, names)}
          disabled={!canRemove}
          onClick={onRemove}
        >
          <Trash2 />
        </Button>
      )}
    </div>
  );
}

function moved<T>(items: readonly T[], from: number, to: number): T[] {
  const result = [...items];
  const [item] = result.splice(from, 1);
  if (item !== undefined) result.splice(to, 0, item);
  return result;
}

function AddButton({ itemLabel, onClick }: { itemLabel: string; onClick: () => void }) {
  return (
    <Button type="button" variant="secondary" size="sm" className="self-start" onClick={onClick}>
      <Plus />
      {format(t.siteContent.addItem, { item: itemLabel.toLowerCase() })}
    </Button>
  );
}

function ListFrame({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="text-body-md text-foreground mb-3 font-semibold">{label}</legend>
      {children}
      {error ? <FieldError>{error}</FieldError> : null}
    </fieldset>
  );
}

function StringsEditor({
  field,
  value,
  path,
  errors,
  onChange,
}: {
  field: SiteStringsField;
  value: string[];
  path: string;
  errors: ErrorMap;
  onChange: (value: string[]) => void;
}) {
  return (
    <ListFrame label={field.label} error={errors.get(path)}>
      {value.length === 0 ? <FieldHint>{t.siteContent.emptyList}</FieldHint> : null}
      {value.map((item, index) => (
        <div key={index} className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <TextControl
              label={format(t.siteContent.itemTitle, { item: field.itemLabel, number: index + 1 })}
              value={item}
              max={field.maxLength}
              multiline={field.multiline}
              error={errors.get(`${path}.${index}`)}
              onChange={(next) =>
                onChange(value.map((current, at) => (at === index ? next : current)))
              }
            />
          </div>
          <div className="pt-5">
            <ItemActions
              itemLabel={field.itemLabel}
              index={index}
              count={value.length}
              fixed={field.min === field.max}
              canRemove={value.length > field.min}
              onMove={(to) => onChange(moved(value, index, to))}
              onRemove={() => onChange(value.filter((_, at) => at !== index))}
            />
          </div>
        </div>
      ))}
      {value.length < field.max ? (
        <AddButton itemLabel={field.itemLabel} onClick={() => onChange([...value, ''])} />
      ) : null}
    </ListFrame>
  );
}

/** A new card with every field empty. */
function blankItem(fields: readonly SiteField[]): Values {
  return Object.fromEntries(
    fields.map((field) => [field.key, field.kind === 'strings' || field.kind === 'list' ? [] : '']),
  );
}

function ListEditor({
  field,
  value,
  path,
  errors,
  onChange,
}: {
  field: SiteListField;
  value: Values[];
  path: string;
  errors: ErrorMap;
  onChange: (value: Values[]) => void;
}) {
  return (
    <ListFrame label={field.label} error={errors.get(path)}>
      {value.length === 0 ? <FieldHint>{t.siteContent.emptyList}</FieldHint> : null}
      {value.map((item, index) => {
        const title = format(t.siteContent.itemTitle, {
          item: field.itemLabel,
          number: index + 1,
        });
        return (
          <div
            key={index}
            role="group"
            aria-label={title}
            className="border-input flex flex-col gap-4 rounded-2xl border p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-body-sm text-text-secondary font-semibold">{title}</p>
              <ItemActions
                itemLabel={field.itemLabel}
                index={index}
                count={value.length}
                fixed={field.min === field.max}
                canRemove={value.length > field.min}
                onMove={(to) => onChange(moved(value, index, to))}
                onRemove={() => onChange(value.filter((_, at) => at !== index))}
              />
            </div>
            <FieldsEditor
              fields={field.fields}
              value={item}
              prefix={`${path}.${index}.`}
              errors={errors}
              onChange={(next) =>
                onChange(value.map((current, at) => (at === index ? next : current)))
              }
            />
          </div>
        );
      })}
      {value.length < field.max ? (
        <AddButton
          itemLabel={field.itemLabel}
          onClick={() => onChange([...value, blankItem(field.fields)])}
        />
      ) : null}
    </ListFrame>
  );
}

/** The form of a group of fields, built from their description. */
export function FieldsEditor({
  fields,
  value,
  prefix = '',
  errors,
  onChange,
}: {
  fields: readonly SiteField[];
  value: Values;
  prefix?: string;
  errors: ErrorMap;
  onChange: (value: Values) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      {fields.map((field) => {
        const path = `${prefix}${field.key}`;
        const set = (next: unknown) => onChange({ ...value, [field.key]: next });

        if (field.kind === 'strings') {
          return (
            <StringsEditor
              key={field.key}
              field={field}
              value={(value[field.key] as string[] | undefined) ?? []}
              path={path}
              errors={errors}
              onChange={set}
            />
          );
        }
        if (field.kind === 'list') {
          return (
            <ListEditor
              key={field.key}
              field={field}
              value={(value[field.key] as Values[] | undefined) ?? []}
              path={path}
              errors={errors}
              onChange={set}
            />
          );
        }
        const isLink = field.kind === 'link';
        return (
          <TextControl
            key={field.key}
            label={field.label}
            value={(value[field.key] as string | undefined) ?? ''}
            max={field.kind === 'link' ? SITE_LINK_MAX_LENGTH : field.max}
            multiline={field.kind === 'multiline'}
            inputMode={isLink ? 'url' : undefined}
            optional={field.optional}
            hint={field.hint}
            error={errors.get(path)}
            onChange={set}
          />
        );
      })}
    </div>
  );
}
