import type { Metadata } from 'next';

import { SiteContentPage } from '@/features/site-content/components/site-content-page';
import { t } from '@/locales';

export const metadata: Metadata = { title: t.siteContent.title };

export default function AdminSitePage() {
  return <SiteContentPage />;
}
