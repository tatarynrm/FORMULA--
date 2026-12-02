'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Inbox, Mail, MailCheck, RefreshCw, Send } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

import { mailboxApi, type MailMessageSummary } from '../api/mailbox-api';

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('uk-UA', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );

export function MailboxPage() {
  const queryClient = useQueryClient();
  const [folder, setFolder] = useState<'inbox' | 'sent'>('inbox');
  const [selected, setSelected] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const status = useQuery({ queryKey: ['admin-mail', 'status'], queryFn: mailboxApi.status });
  const list = useQuery({
    queryKey: ['admin-mail', folder],
    queryFn: folder === 'inbox' ? mailboxApi.inbox : mailboxApi.sent,
    enabled: status.data?.configured === true,
  });
  const message = useQuery({
    queryKey: ['admin-mail', 'message', folder, selected],
    queryFn: () =>
      folder === 'inbox' ? mailboxApi.read(selected!) : mailboxApi.readSent(selected!),
    enabled: selected !== null,
  });
  const reply = useMutation({
    mutationFn: () => mailboxApi.reply(selected!, replyText),
    onSuccess: async () => {
      setReplyText('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-mail', 'inbox'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-mail', 'sent'] }),
      ]);
    },
  });

  const items = list.data ?? [];
  const chooseFolder = (value: 'inbox' | 'sent') => {
    setFolder(value);
    setSelected(null);
  };

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Пошта підтримки</h1>
          <p className="text-muted-foreground mt-1">
            Читання вхідних листів і відповіді студентам із браузера.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => void list.refetch()}
          disabled={!status.data?.configured || list.isFetching}
        >
          <RefreshCw className={list.isFetching ? 'animate-spin' : ''} /> Оновити
        </Button>
      </header>

      {status.data?.configured === false && (
        <section className="bg-muted/50 rounded-2xl border p-6">
          <h2 className="font-semibold">Поштова скринька ще не підключена</h2>
          <p className="text-muted-foreground mt-2">
            Додайте IMAP і SMTP налаштування в env API та перезапустіть сервер. Покрокові інструкції
            — у файлі EMAIL_SETUP.md у корені проєкту.
          </p>
        </section>
      )}

      {status.data?.configured && (
        <section className="bg-card grid min-h-[620px] overflow-hidden rounded-2xl border lg:grid-cols-[330px_minmax(0,1fr)]">
          <aside className="flex min-h-0 flex-col border-b lg:border-r lg:border-b-0">
            <div className="flex gap-2 border-b p-3">
              <Button
                size="sm"
                variant={folder === 'inbox' ? 'default' : 'ghost'}
                onClick={() => chooseFolder('inbox')}
              >
                <Inbox /> Вхідні
              </Button>
              <Button
                size="sm"
                variant={folder === 'sent' ? 'default' : 'ghost'}
                onClick={() => chooseFolder('sent')}
              >
                <Send /> Надіслані
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {list.isLoading && <p className="text-muted-foreground p-5">Завантажую листи…</p>}
              {list.isError && (
                <p className="text-destructive p-5">
                  Не вдалося підключитися до пошти. Перевірте налаштування провайдера.
                </p>
              )}
              {!list.isLoading && !list.isError && items.length === 0 && (
                <p className="text-muted-foreground p-5">Тут поки немає листів.</p>
              )}
              {items.map((item) => (
                <MessageRow
                  key={item.uid}
                  item={item}
                  active={selected === item.uid}
                  onClick={() => setSelected(item.uid)}
                />
              ))}
            </div>
          </aside>
          <article className="flex min-w-0 flex-col">
            {!selected && (
              <div className="text-muted-foreground grid flex-1 place-items-center p-8 text-center">
                <div>
                  <Mail className="mx-auto mb-3 size-9 opacity-50" />
                  Оберіть лист, щоб прочитати{folder === 'inbox' ? ' та відповісти' : ''}.
                </div>
              </div>
            )}
            {selected !== null && message.data && (
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="border-b p-5 md:p-7">
                  <h2 className="text-xl font-semibold">{message.data.subject}</h2>
                  <p className="text-muted-foreground mt-2 break-all">
                    {folder === 'inbox' ? 'Від' : 'Кому'}:{' '}
                    {folder === 'inbox' ? message.data.from : message.data.to}
                  </p>
                  <p className="text-muted-foreground text-sm">{formatDate(message.data.date)}</p>
                </div>
                <div className="min-h-40 flex-1 overflow-y-auto p-5 md:p-7">
                  <pre className="font-sans text-sm leading-7 break-words whitespace-pre-wrap">
                    {message.data.text}
                  </pre>
                </div>
                {folder === 'inbox' && (
                  <form
                    className="border-t p-4 md:p-6"
                    onSubmit={(event) => {
                      event.preventDefault();
                      reply.mutate();
                    }}
                  >
                    <label className="mb-2 block text-sm font-medium" htmlFor="mail-reply">
                      Ваша відповідь
                    </label>
                    <Textarea
                      id="mail-reply"
                      value={replyText}
                      onChange={(event) => setReplyText(event.target.value)}
                      maxLength={20_000}
                      rows={5}
                      placeholder="Напишіть відповідь…"
                    />
                    {reply.isError && (
                      <p className="text-destructive mt-2 text-sm">
                        Не вдалося надіслати. Перевірте SMTP і спробуйте ще раз.
                      </p>
                    )}
                    {reply.isSuccess && (
                      <p className="mt-2 text-sm text-emerald-700">
                        Відповідь надіслано з пошти підтримки.
                      </p>
                    )}
                    <div className="mt-3 flex justify-end">
                      <Button type="submit" disabled={!replyText.trim() || reply.isPending}>
                        <Send />
                        {reply.isPending ? 'Надсилаю…' : 'Надіслати відповідь'}
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}
            {selected !== null && message.isLoading && (
              <p className="text-muted-foreground p-8">Відкриваю лист…</p>
            )}
          </article>
        </section>
      )}
    </main>
  );
}

function MessageRow({
  item,
  active,
  onClick,
}: {
  item: MailMessageSummary;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`hover:bg-muted/60 w-full border-b p-4 text-left transition-colors ${active ? 'bg-muted' : ''}`}
    >
      <span className="flex items-center gap-2 font-medium">
        {item.unread ? (
          <Mail className="text-primary size-4 shrink-0" />
        ) : (
          <MailCheck className="text-muted-foreground size-4 shrink-0" />
        )}
        <span className="truncate">{item.fromName}</span>
      </span>
      <span className="mt-1 block truncate text-sm">{item.subject}</span>
      <span className="text-muted-foreground mt-1 block text-xs">{formatDate(item.date)}</span>
    </button>
  );
}
