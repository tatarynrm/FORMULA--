import type { Metadata } from 'next';

import { TestCollectionScreen } from '@/features/learning/components/lists/test-collection-screen';
import { t } from '@/locales';

export const metadata: Metadata = { title: t.learning.collections.base.pageTitle };

interface BasesPageProps {
  searchParams: Promise<{ subject?: string; topic?: string }>;
}

export default async function BasesPage({ searchParams }: BasesPageProps) {
  const { subject, topic } = await searchParams;
  return (
    <TestCollectionScreen
      // A new address (another saved topic) starts the screen with its filters.
      key={`${subject ?? ''}|${topic ?? ''}`}
      collection="base"
      initialFilters={{ category: subject, topic }}
    />
  );
}
