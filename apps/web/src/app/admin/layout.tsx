import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { AdminGuard } from '@/features/auth/components/admin-guard';
import { DashboardShell } from '@/features/dashboard/components/dashboard-shell';
import { NotificationRealtimeBridge } from '@/features/notifications/components/notification-realtime-bridge';
import { RealtimeProvider } from '@/features/realtime/realtime-provider';
import { t } from '@/locales';

export const metadata: Metadata = {
  title: { default: t.admin.title, template: `%s | ${t.admin.title}` },
  robots: { index: false, follow: false },
};

// Шари захисту: `proxy.ts` (немає сесії або token студента -> redirect), `AdminGuard`
// (перевірка ролі, коли користувача завантажено) і `@Roles('admin')` на кожному admin-маршруті api.
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RealtimeProvider>
      <NotificationRealtimeBridge />
      <DashboardShell homeHref="/admin">
        <AdminGuard>{children}</AdminGuard>
      </DashboardShell>
    </RealtimeProvider>
  );
}
