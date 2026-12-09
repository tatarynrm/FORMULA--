import type { Metadata } from 'next';

import { TelegramLeadsAdminPage } from '@/features/telegram/components/telegram-leads-admin-page';

export const metadata: Metadata = { title: 'Заявки з Telegram' };

export default function TelegramLeadsPage() {
  return <TelegramLeadsAdminPage />;
}
