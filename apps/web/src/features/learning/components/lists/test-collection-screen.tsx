'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';

import { EmptyState } from '@/components/common/empty-state';
import { PageHeader } from '@/components/common/page-header';
import { SearchField } from '@/components/common/search-field';
import { Button } from '@/components/ui/button';
import { t } from '@/locales';

import { SaveTopicButton } from '@/features/study/components/save-buttons';

import { SEARCH_DEBOUNCE_MS } from '../../constants';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useCollectionTests, useTestFilters } from '../../hooks/use-tests';
import type { ListedCollection, TestFilterValues } from '../../types';
import { TestList } from '../tests/test-list';
import { TestFilters } from './test-filters';

/**
 * Список тестів однієї колекції (бази, буклети або AMPS): пошук, фільтри з опублікованих тестів
 * і картки, що починають, продовжують або перездають тест.
 */
export function TestCollectionScreen({
  collection,
  initialFilters = {},
}: {
  collection: ListedCollection;
  /** З адреси, наприклад збережена тема відкриває бази вже відфільтрованими. */
  initialFilters?: TestFilterValues;
}) {
  const copy = t.learning.collections;
  const text = copy[collection];
  const pathname = usePathname();

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<TestFilterValues>(initialFilters);
  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS).trim();

  const options = useTestFilters(collection, collection === 'base' ? filters.category : undefined);
  const tests = useCollectionTests({
    collection,
    ...filters,
    ...(debouncedSearch ? { q: debouncedSearch } : {}),
  });

  const isFiltered =
    debouncedSearch !== '' ||
    filters.category !== undefined ||
    filters.year !== undefined ||
    filters.specialty !== undefined ||
    filters.topic !== undefined ||
    filters.day !== undefined;

  function resetFilters() {
    setSearch('');
    setFilters({});
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={text.title}
        action={
          <SearchField
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={text.searchPlaceholder}
            aria-label={text.searchPlaceholder}
          />
        }
      />

      <TestFilters
        collection={collection}
        options={options.data}
        values={filters}
        onChange={setFilters}
      />

      {collection === 'base' && filters.category && filters.topic ? (
        <SaveTopicButton subject={filters.category} topic={filters.topic} />
      ) : null}

      <TestList
        tests={tests.data}
        isPending={tests.isPending}
        isError={tests.isError}
        isRefreshing={tests.isPlaceholderData}
        onRetry={() => void tests.refetch()}
        origin={pathname}
        empty={
          isFiltered ? (
            <EmptyState
              title={copy.noResults.title}
              description={copy.noResults.description}
              action={
                <Button type="button" variant="secondary" onClick={resetFilters}>
                  {copy.filters.reset}
                </Button>
              }
            />
          ) : (
            <EmptyState title={copy.empty.title} description={copy.empty.description} />
          )
        }
      />
    </div>
  );
}
