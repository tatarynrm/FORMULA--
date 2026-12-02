'use client';

import {
  FOLDER_GROUPS,
  FOLDER_NAME_MAX_LENGTH,
  type FolderChoice,
  type FolderGroup,
} from '@formula/shared';
import { Folder, FolderPlus } from 'lucide-react';
import { type FormEvent, useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { t } from '@/locales';

import { useSavedOverview } from '../hooks/use-study';

interface SaveDialogProps {
  open: boolean;
  onClose: () => void;
  /** Зберігає у вибрану папку (`null`: без неї). Діалог закривається, коли це завершується. */
  onSave: (folder: FolderChoice) => Promise<unknown>;
}

/**
 * "Куди зберегти?": КРОК-1 / КРОК-2 / Інше, then a folder of that group (own ones, the names the
 * team offers, or a new one typed by the student). Both steps can be skipped.
 */
export function SaveDialog({ open, onClose, onSave }: SaveDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      {/* Вміст монтується наново щоразу, тож діалог завжди починається з першого кроку. */}
      {open ? <SaveSteps onClose={onClose} onSave={onSave} /> : null}
    </Dialog>
  );
}

function SaveSteps({ onClose, onSave }: Omit<SaveDialogProps, 'open'>) {
  const copy = t.learning.study.dialog;
  const inputId = useId();
  const overview = useSavedOverview();
  const [group, setGroup] = useState<FolderGroup | null>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function save(folder: FolderChoice) {
    setSaving(true);
    setFailed(false);
    try {
      await onSave(folder);
      onClose();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  const own = (overview.data?.folders ?? []).filter((folder) => folder.group === group);
  const ownNames = new Set(own.map((folder) => folder.name.toLocaleLowerCase('uk')));
  const offered = (overview.data?.presets ?? []).filter(
    (preset) => preset.group === group && !ownNames.has(preset.name.toLocaleLowerCase('uk')),
  );

  function createOwn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Діалог може стояти всередині іншої форми або клікабельної картки.
    event.stopPropagation();
    const trimmed = name.trim();
    if (group && trimmed) void save({ group, name: trimmed });
  }

  return (
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>{group ? t.learning.study.groups[group] : copy.title}</DialogTitle>
        <DialogDescription>{group ? copy.folderHint : copy.groupHint}</DialogDescription>
      </DialogHeader>

      {group === null ? (
        <div className="flex flex-col gap-2">
          {FOLDER_GROUPS.map((key) => (
            <Button
              key={key}
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={() => setGroup(key)}
            >
              {t.learning.study.groups[key]}
            </Button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {own.length + offered.length === 0 ? (
            <p className="text-body-sm text-muted-foreground">{copy.noFolders}</p>
          ) : (
            <ul className="flex max-h-64 flex-col gap-2 overflow-y-auto p-1">
              {[
                ...own.map((folder) => ({ ...folder, choice: { id: folder.id } as FolderChoice })),
                ...offered.map((preset) => ({
                  ...preset,
                  choice: { group, name: preset.name } as FolderChoice,
                })),
              ].map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void save(item.choice)}
                    className="bg-secondary hover:bg-accent focus-visible:ring-ring text-body-md text-foreground flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left font-medium outline-none focus-visible:ring-[3px] disabled:opacity-60"
                  >
                    <Folder className="text-primary size-5 shrink-0" aria-hidden />
                    <span className="min-w-0 break-words">{item.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={createOwn} className="flex flex-col gap-2">
            <Label htmlFor={inputId}>{copy.newFolder}</Label>
            <Input
              id={inputId}
              value={name}
              maxLength={FOLDER_NAME_MAX_LENGTH}
              placeholder={copy.newFolderPlaceholder}
              autoComplete="off"
              onChange={(event) => setName(event.target.value)}
            />
            <Button type="submit" variant="secondary" disabled={saving || !name.trim()}>
              <FolderPlus aria-hidden />
              {copy.create}
            </Button>
          </form>
        </div>
      )}

      {failed ? (
        <p role="alert" className="text-body-sm text-input-error-text">
          {copy.error}
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        {group ? (
          <Button type="button" variant="ghost" disabled={saving} onClick={() => setGroup(null)}>
            {copy.back}
          </Button>
        ) : (
          <span />
        )}
        <Button type="button" disabled={saving} onClick={() => void save(null)}>
          {copy.skip}
        </Button>
      </div>
    </DialogContent>
  );
}
