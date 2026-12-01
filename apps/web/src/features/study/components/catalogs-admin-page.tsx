'use client';

import {
  DICTIONARY_KINDS,
  DICTIONARY_VALUE_MAX_LENGTH,
  FOLDER_GROUPS,
  FOLDER_NAME_MAX_LENGTH,
} from '@formula/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { useState } from 'react';

import { LogoLoader } from '@/components/common/logo-loader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AdminPageHeader } from '@/features/admin/components/admin-page-header';
import { ConfirmDialog } from '@/features/admin/components/confirm-dialog';
import { ErrorNotice } from '@/features/admin/components/error-notice';
import { SectionCard } from '@/features/admin/components/section-card';
import { describeApiError } from '@/features/admin/utils/api-error';
import { format } from '@/lib/format';
import { t } from '@/locales';

import { catalogsApi } from '../api/study-api';
import { DICTIONARY_KEY, SAVED_KEY, useDictionary } from '../hooks/use-study';

const PRESETS_KEY = ['study', 'folder-presets'] as const;

interface ListEditorProps {
  title: string;
  description?: string;
  items: readonly { id: string; label: string }[];
  maxLength: number;
  inputMode?: 'numeric';
  busy: boolean;
  onAdd: (value: string) => Promise<boolean>;
  onRemove: (id: string) => void;
}

/** One list: chips with a remove button, and a field to add a value. */
function ListEditor({
  title,
  description,
  items,
  maxLength,
  inputMode,
  busy,
  onAdd,
  onRemove,
}: ListEditorProps) {
  const copy = t.adminContent.catalogs;
  const [value, setValue] = useState('');
  const [removing, setRemoving] = useState<{ id: string; label: string } | null>(null);

  return (
    <SectionCard title={title} description={description}>
      {items.length === 0 ? (
        <p className="text-body-sm text-muted-foreground">{copy.empty}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="bg-secondary text-body-sm text-foreground flex items-center gap-1 rounded-full py-1 pr-1 pl-3 font-medium"
            >
              {item.label}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={format(copy.removeItem, { name: item.label })}
                disabled={busy}
                onClick={() => setRemoving(item)}
              >
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = value.trim();
          if (!trimmed) return;
          void onAdd(trimmed).then((added) => added && setValue(''));
        }}
      >
        <Input
          aria-label={format(copy.addTo, { list: title })}
          placeholder={copy.addPlaceholder}
          value={value}
          maxLength={maxLength}
          inputMode={inputMode}
          autoComplete="off"
          onChange={(event) => setValue(event.target.value)}
          className="max-w-sm flex-1"
        />
        <Button type="submit" variant="secondary" disabled={busy || !value.trim()}>
          <Plus aria-hidden />
          {copy.add}
        </Button>
      </form>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={format(copy.removeTitle, { name: removing?.label ?? '' })}
        description={copy.removeDescription}
        confirmLabel={copy.remove}
        onConfirm={() => removing && onRemove(removing.id)}
      />
    </SectionCard>
  );
}

/** `/admin/catalogs`: the lists of the test forms and the folder names offered to students. */
export function CatalogsAdminPage() {
  const copy = t.adminContent.catalogs;
  const queryClient = useQueryClient();
  const dictionary = useDictionary();
  const presets = useQuery({ queryKey: PRESETS_KEY, queryFn: catalogsApi.folders });
  const [notice, setNotice] = useState<string | null>(null);

  const change = useMutation({
    mutationFn: (work: () => Promise<unknown>) => work(),
    onMutate: () => setNotice(null),
    onError: (error) => setNotice(describeApiError(error, copy.error)),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: DICTIONARY_KEY }),
        queryClient.invalidateQueries({ queryKey: PRESETS_KEY }),
        queryClient.invalidateQueries({ queryKey: SAVED_KEY }),
      ]),
  });

  const run = (work: () => Promise<unknown>) =>
    change.mutateAsync(work).then(
      () => true,
      () => false,
    );

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={copy.title} />
      <p className="text-body-sm text-text-secondary max-w-3xl">{copy.intro}</p>
      <ErrorNotice message={notice} />

      {dictionary.isPending || presets.isPending ? <LogoLoader size="lg" fill /> : null}
      {dictionary.isError || presets.isError ? <ErrorNotice message={copy.loadError} /> : null}

      {dictionary.data
        ? DICTIONARY_KINDS.map((kind) => (
            <ListEditor
              key={kind}
              title={copy.kinds[kind]}
              items={dictionary.byKind[kind].map((entry) => ({
                id: entry.id,
                label: entry.value,
              }))}
              maxLength={kind === 'year' ? 4 : DICTIONARY_VALUE_MAX_LENGTH}
              inputMode={kind === 'year' ? 'numeric' : undefined}
              busy={change.isPending}
              onAdd={(value) => run(() => catalogsApi.addEntry(kind, value))}
              onRemove={(id) => void run(() => catalogsApi.removeEntry(id))}
            />
          ))
        : null}

      {presets.data
        ? FOLDER_GROUPS.map((group) => (
            <ListEditor
              key={group}
              title={format(copy.folders, { group: t.learning.study.groups[group] })}
              description={copy.foldersHint}
              items={presets.data
                .filter((preset) => preset.group === group)
                .map((preset) => ({ id: preset.id, label: preset.name }))}
              maxLength={FOLDER_NAME_MAX_LENGTH}
              busy={change.isPending}
              onAdd={(name) => run(() => catalogsApi.addFolder(group, name))}
              onRemove={(id) => void run(() => catalogsApi.removeFolder(id))}
            />
          ))
        : null}
    </div>
  );
}
