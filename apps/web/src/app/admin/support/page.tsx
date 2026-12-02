import type { Metadata } from 'next';
import { Suspense } from 'react';

import { AdminSupport } from '@/features/chat/components/admin-support';
import { t } from '@/locales';

export const metadata: Metadata = { title: t.chat.admin.title };

// AdminSupport читає ?conversation=<id> (глибоке посилання зі сповіщень), для чого потрібна межа Suspense.
export default function AdminSupportPage() {
  return (
    <Suspense>
      <AdminSupport />
    </Suspense>
  );
}
