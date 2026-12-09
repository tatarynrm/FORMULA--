import type { Metadata } from 'next';

import { TelegramCoursesAdminPage } from '@/features/telegram/components/telegram-courses-admin-page';

export const metadata: Metadata = { title: 'Каталог курсів Telegram' };

export default function TelegramCoursesPage() {
  return <TelegramCoursesAdminPage />;
}
