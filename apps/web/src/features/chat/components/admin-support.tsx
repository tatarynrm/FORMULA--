'use client';

import type { ChatStatus } from '@formula/shared';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useState } from 'react';

import { AdminPageHeader } from '@/features/admin/components/admin-page-header';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

import { useInboxRealtime } from '../hooks/use-chat-realtime';
import { AdminThreadPane, NoConversationSelected } from './admin-thread-pane';
import { ConversationList } from './conversation-list';

const PARAM = 'conversation';
/** id потрапляє в шлях api, тому з url приймаємо лише коректно сформований id. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Сторінка підтримки в адмінці: зліва вхідні (завширшки близько 360 px), справа відкрита розмова,
 * починаючи з breakpoint lg; на менших екранах по одному, із кнопкою "назад" у
 * треді. Відкрита розмова живе в url (query-параметр conversation), тож сповіщення
 * може вести просто до неї.
 */
export function AdminSupport() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const param = searchParams.get(PARAM);
  const selectedId = param && UUID.test(param) ? param : null;
  const [status, setStatus] = useState<ChatStatus>('open');
  const [search, setSearch] = useState('');
  useInboxRealtime();

  const select = useCallback(
    (conversationId: string) => router.push(`${pathname}?${PARAM}=${conversationId}`),
    [pathname, router],
  );
  const back = useCallback(() => router.replace(pathname), [pathname, router]);

  return (
    <div className="flex h-[calc(100dvh-(var(--spacing)*28))] min-h-96 flex-col gap-6 md:h-[calc(100dvh-(var(--spacing)*34))] lg:h-[calc(100dvh-(var(--spacing)*30))]">
      <AdminPageHeader title={t.chat.admin.title} />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[calc(var(--spacing)*90)_minmax(0,1fr)]">
        <div className={cn('min-h-0 flex-col', selectedId ? 'hidden lg:flex' : 'flex')}>
          <ConversationList
            status={status}
            onStatusChange={setStatus}
            search={search}
            onSearchChange={setSearch}
            selectedId={selectedId}
            onSelect={select}
          />
        </div>

        <div className={cn('min-h-0 min-w-0 flex-col', selectedId ? 'flex' : 'hidden lg:flex')}>
          {selectedId ? (
            <AdminThreadPane
              key={selectedId}
              conversationId={selectedId}
              onBack={back}
              onStatusKnown={setStatus}
            />
          ) : (
            <NoConversationSelected />
          )}
        </div>
      </div>
    </div>
  );
}
