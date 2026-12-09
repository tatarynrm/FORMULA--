'use client';

import type { TelegramLead, TelegramLeadStatus } from '@formula/shared';
import { useEffect, useState } from 'react';

import { AdminPageHeader } from '@/features/admin/components/admin-page-header';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime } from '@/features/admin/utils/format-date';

import { telegramAdminApi } from '../api/telegram-admin-api';

const STATUS_LABELS: Record<TelegramLeadStatus, string> = {
  new: 'Нова',
  in_progress: 'У роботі',
  answered: 'Відповіли',
  closed: 'Закрита',
};

/** Заявки гостей з Telegram; відповідь надсилається в той самий Telegram-чат. */
export function TelegramLeadsAdminPage() {
  const [leads, setLeads] = useState<TelegramLead[]>([]);
  const [drafts, setDrafts] = useState<
    Record<string, { status: TelegramLeadStatus; internalNote: string; reply: string }>
  >({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function refresh() {
    try {
      const page = await telegramAdminApi.leads();
      setLeads(page.items);
      setDrafts(
        Object.fromEntries(
          page.items.map((lead) => [
            lead.id,
            {
              status: lead.status,
              internalNote: lead.internalNote,
              reply: '',
            },
          ]),
        ),
      );
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не вдалося завантажити заявки');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void telegramAdminApi
      .leads()
      .then((page) => {
        setLeads(page.items);
        setDrafts(
          Object.fromEntries(
            page.items.map((lead) => [
              lead.id,
              {
                status: lead.status,
                internalNote: lead.internalNote,
                reply: '',
              },
            ]),
          ),
        );
      })
      .catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : 'Не вдалося завантажити заявки'),
      )
      .finally(() => setLoading(false));
  }, []);

  function change(
    id: string,
    patch: Partial<{ status: TelegramLeadStatus; internalNote: string; reply: string }>,
  ) {
    setDrafts((current) => ({
      ...current,
      [id]: {
        ...current[id],
        status: current[id]?.status ?? 'new',
        internalNote: current[id]?.internalNote ?? '',
        reply: current[id]?.reply ?? '',
        ...patch,
      },
    }));
  }

  async function save(lead: TelegramLead) {
    const draft = drafts[lead.id];
    if (!draft) return;
    setBusy(lead.id);
    try {
      await telegramAdminApi.updateLead(lead.id, {
        status: draft.reply.trim() ? 'answered' : draft.status,
        internalNote: draft.internalNote,
        ...(draft.reply.trim() ? { reply: draft.reply.trim() } : {}),
      });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не вдалося зберегти заявку');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader title="Заявки з Telegram" />
      <p className="text-body-sm text-text-secondary">
        Гості не створюють акаунт Formula. Відповідь тут надсилається в Telegram; внутрішня примітка
        користувачу не показується.
      </p>
      {error ? (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      ) : null}
      {loading ? <p>Завантаження…</p> : null}
      {!loading && leads.length === 0 ? (
        <p className="text-text-secondary rounded-2xl border p-5">Нових звернень поки немає.</p>
      ) : null}
      <div className="flex flex-col gap-4">
        {leads.map((lead) => {
          const draft = drafts[lead.id];
          return (
            <article
              key={lead.id}
              className="bg-card border-border flex flex-col gap-4 rounded-2xl border p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">
                    {lead.telegramName || 'Користувач Telegram'}
                    {lead.telegramUsername ? ` · @${lead.telegramUsername}` : ''}
                  </h2>
                  <p className="text-body-xs text-muted-foreground">
                    {formatDateTime(lead.createdAt)}
                    {lead.courseTitle ? ` · Курс: ${lead.courseTitle}` : ''}
                  </p>
                </div>
                <p className="text-body-sm text-text-secondary">
                  ID Telegram: {lead.telegramUserId}
                </p>
              </div>
              <p className="bg-muted/40 rounded-xl p-4 whitespace-pre-wrap">{lead.message}</p>
              {draft ? (
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`lead-status-${lead.id}`}>Статус</Label>
                      <select
                        id={`lead-status-${lead.id}`}
                        className="bg-background border-input h-10 rounded-full border px-3"
                        value={draft.status}
                        onChange={(e) =>
                          change(lead.id, { status: e.target.value as TelegramLeadStatus })
                        }
                      >
                        {Object.entries(STATUS_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`lead-note-${lead.id}`}>Внутрішня примітка</Label>
                      <Textarea
                        id={`lead-note-${lead.id}`}
                        maxLength={2000}
                        value={draft.internalNote}
                        onChange={(e) => change(lead.id, { internalNote: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`lead-reply-${lead.id}`}>Відповідь у Telegram</Label>
                    <Textarea
                      id={`lead-reply-${lead.id}`}
                      maxLength={3000}
                      placeholder="Напишіть відповідь користувачу…"
                      value={draft.reply}
                      onChange={(e) => change(lead.id, { reply: e.target.value })}
                    />
                    <p className="text-body-xs text-muted-foreground">
                      Якщо залишити поле порожнім, збережеться лише статус і примітка.
                    </p>
                  </div>
                </div>
              ) : null}
              <div>
                <Button type="button" disabled={busy === lead.id} onClick={() => void save(lead)}>
                  {busy === lead.id ? 'Збереження…' : 'Зберегти заявку'}
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
