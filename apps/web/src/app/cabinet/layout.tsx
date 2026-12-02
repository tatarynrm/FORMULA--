import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { DashboardShell } from '@/features/dashboard/components/dashboard-shell';
import { StartTestProvider } from '@/features/learning/components/start/start-test-provider';
import { AccessUnlockDialog } from '@/features/notifications/components/access-unlock-dialog';
import { NotificationRealtimeBridge } from '@/features/notifications/components/notification-realtime-bridge';
import { RealtimeProvider } from '@/features/realtime/realtime-provider';
import { t } from '@/locales';

export const metadata: Metadata = {
  title: { default: t.cabinet.nav.home, template: `%s | ${t.brand.name}` },
  // Приватна зона: ніколи не показувати в пошуковій видачі.
  robots: { index: false, follow: false },
};

// Доступ перевіряють `proxy.ts` (є cookie) і `SessionGuard` (сесія ще дійсна).
// `StartTestProvider` тримає єдиний діалог "розпочати тест", який можуть відкрити будь-який список і результат.
// `RealtimeProvider` тримає живий потік (сповіщення, чат) відкритим у всьому кабінеті.
// `AccessUnlockDialog` вітає зі щойно відкритим адміном предметом чи підтемою, на будь-якій сторінці.
export default function CabinetLayout({ children }: { children: ReactNode }) {
  return (
    <RealtimeProvider>
      <NotificationRealtimeBridge />
      <DashboardShell homeHref="/cabinet">
        <StartTestProvider>{children}</StartTestProvider>
      </DashboardShell>
      <AccessUnlockDialog />
    </RealtimeProvider>
  );
}
