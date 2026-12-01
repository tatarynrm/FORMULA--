'use client';

import { FOLDER_NAME_MAX_LENGTH, type UserFolder } from '@formula/shared';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/features/admin/components/confirm-dialog';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

import { studyApi } from '../api/study-api';
import { useSavedMutation } from '../hooks/use-study';

/** `'all'`, `'none'` (without a folder) or a folder id. */
export type FolderFilter = string;

export function inFolder(filter: FolderFilter, folderId: string | null): boolean {
  if (filter === 'all') return true;
  if (filter === 'none') return folderId === null;
  return folderId === filter;
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'text-body-sm focus-visible:ring-ring rounded-full border px-4 py-2 font-medium outline-none focus-visible:ring-[3px]',
        active
          ? 'bg-primary text-primary-foreground border-primary'
          : 'bg-surface-raised border-input text-foreground hover:bg-accent',
      )}
    >
      {children}
    </button>
  );
}

function RenameDialog({
  folder,
  onClose,
  onRename,
}: {
  folder: UserFolder;
  onClose: () => void;
  onRename: (name: string) => void;
}) {
  const copy = t.learning.study.folders;
  const [name, setName] = useState(folder.name);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{copy.renameTitle}</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim()) onRename(name.trim());
          }}
        >
          <Input
            aria-label={copy.renameTitle}
            value={name}
            maxLength={FOLDER_NAME_MAX_LENGTH}
            onChange={(event) => setName(event.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              {copy.cancel}
            </Button>
            <Button type="submit" disabled={!name.trim()}>
              {copy.save}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The folder chips of "Збережені", with renaming and deleting the chosen folder. */
export function SavedFolders({
  folders,
  value,
  onChange,
}: {
  folders: readonly UserFolder[];
  value: FolderFilter;
  onChange: (value: FolderFilter) => void;
}) {
  const copy = t.learning.study.folders;
  const change = useSavedMutation();
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const selected = folders.find((folder) => folder.id === value);

  if (folders.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label={copy.label} className="flex flex-wrap items-center gap-2">
        <Chip active={value === 'all'} onClick={() => onChange('all')}>
          {copy.all}
        </Chip>
        {folders.map((folder) => (
          <Chip key={folder.id} active={value === folder.id} onClick={() => onChange(folder.id)}>
            {folder.name}
            <span className="opacity-70"> · {t.learning.study.groups[folder.group]}</span>
          </Chip>
        ))}
        <Chip active={value === 'none'} onClick={() => onChange('none')}>
          {copy.none}
        </Chip>
        {selected ? (
          <span className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={copy.rename}
              title={copy.rename}
              onClick={() => setRenaming(true)}
            >
              <Pencil aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={copy.delete}
              title={copy.delete}
              onClick={() => setDeleting(true)}
            >
              <Trash2 aria-hidden />
            </Button>
          </span>
        ) : null}
      </div>

      {change.isError ? (
        <p role="alert" className="text-body-sm text-input-error-text">
          {copy.error}
        </p>
      ) : null}

      {selected && renaming ? (
        <RenameDialog
          folder={selected}
          onClose={() => setRenaming(false)}
          onRename={(name) => {
            setRenaming(false);
            change.mutate(() => studyApi.renameFolder(selected.id, name));
          }}
        />
      ) : null}
      <ConfirmDialog
        open={deleting && selected !== undefined}
        onOpenChange={setDeleting}
        title={copy.deleteTitle}
        description={copy.deleteDescription}
        confirmLabel={copy.delete}
        onConfirm={() => {
          if (!selected) return;
          change.mutate(() => studyApi.deleteFolder(selected.id));
          onChange('all');
        }}
      />
    </div>
  );
}
