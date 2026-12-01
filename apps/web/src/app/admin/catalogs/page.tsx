import type { Metadata } from 'next';

import { CatalogsAdminPage } from '@/features/study/components/catalogs-admin-page';
import { t } from '@/locales';

export const metadata: Metadata = { title: t.adminContent.catalogs.title };

export default function AdminCatalogsPage() {
  return <CatalogsAdminPage />;
}
