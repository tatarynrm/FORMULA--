import type { Metadata } from 'next';

import { MailboxPage } from '@/features/admin/components/mailbox-page';

export const metadata: Metadata = { title: 'Пошта підтримки' };

export default function AdminMailPage() {
  return <MailboxPage />;
}
