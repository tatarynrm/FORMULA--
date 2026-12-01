'use client';

import type { StudentTestSummary, TestCollection } from '@formula/shared';
import { useState } from 'react';

import { EmptyState } from '@/components/common/empty-state';
import { PageHeader } from '@/components/common/page-header';
import { SearchField } from '@/components/common/search-field';
import {
  type FolderFilter,
  SavedFolders,
  inFolder,
} from '@/features/study/components/saved-folders';
import { SavedQuestionList, SavedTopicList } from '@/features/study/components/saved-lists';
import { useSavedOverview } from '@/features/study/hooks/use-study';
import { t } from '@/locales';

import { useFavoriteTests } from '../../hooks/use-tests';
import { LEARNING_ROUTES } from '../../utils/paths';
import { PillTabPanel, PillTabs } from '../pill-tabs';
import { TestList } from '../tests/test-list';

type TestTab = 'all' | TestCollection;

/** "Усі, Бази, Буклети, Тести, АМПС". Tests of a subtopic are called just "Тести" here. */
const TEST_TABS = [
  'all',
  'base',
  'booklet',
  'subtopic',
  'amps',
] as const satisfies readonly TestTab[];

const SAVED_TABS = [...TEST_TABS, 'questions', 'topics'] as const;
type SavedTab = (typeof SAVED_TABS)[number];

function inTab(tests: readonly StudentTestSummary[], tab: TestTab): StudentTestSummary[] {
  return tab === 'all' ? [...tests] : tests.filter((test) => test.collection === tab);
}

/** Everything the student saved: whole tests, single questions and base topics, by folder. */
export function SavedScreen() {
  const copy = t.learning.saved;
  const favorites = useFavoriteTests();
  const overview = useSavedOverview();
  const [tab, setTab] = useState<SavedTab>('all');
  const [search, setSearch] = useState('');
  const [folder, setFolder] = useState<FolderFilter>('all');

  const query = search.trim().toLocaleLowerCase('uk');
  const matches = (text: string) => text.toLocaleLowerCase('uk').includes(query);
  const testFolders = overview.data?.testFolders ?? {};

  // A test that was just unsaved leaves the list at once, before the api list is re-read.
  // The subtopic name counts in the search too: tests of a subtopic are titled after their category.
  const tests = favorites.data?.filter(
    (test) =>
      test.isFavorite &&
      inFolder(folder, testFolders[test.id] ?? null) &&
      matches(`${test.title} ${test.subtopicTitle ?? ''}`),
  );
  const questions = (overview.data?.questions ?? []).filter(
    (item) => inFolder(folder, item.folderId) && matches(`${item.body} ${item.testTitle}`),
  );
  const topics = (overview.data?.topics ?? []).filter(
    (item) => inFolder(folder, item.folderId) && matches(`${item.subject} ${item.topic}`),
  );

  function emptyFor(tabId: TestTab) {
    if (query) {
      return <EmptyState title={copy.noResults.title} description={copy.noResults.description} />;
    }
    if (tabId === 'all' && folder === 'all') {
      return <EmptyState title={copy.empty.title} description={copy.empty.description} />;
    }
    return <EmptyState title={copy.emptyTab.title} />;
  }

  function countOf(id: SavedTab): number {
    if (id === 'questions') return questions.length;
    if (id === 'topics') return topics.length;
    return inTab(tests ?? [], id).length;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={copy.title}
        action={
          <SearchField
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={copy.searchPlaceholder}
            aria-label={copy.searchPlaceholder}
          />
        }
      />

      <SavedFolders folders={overview.data?.folders ?? []} value={folder} onChange={setFolder} />

      <PillTabs
        value={tab}
        onValueChange={setTab}
        label={copy.tabsLabel}
        items={SAVED_TABS.map((id) => ({
          id,
          label: copy.tabs[id],
          ...(tests && overview.data ? { count: countOf(id) } : {}),
        }))}
      >
        {TEST_TABS.map((id) => (
          <PillTabPanel key={id} value={id}>
            <TestList
              tests={tests ? inTab(tests, id) : undefined}
              isPending={favorites.isPending}
              isError={favorites.isError}
              onRetry={() => void favorites.refetch()}
              origin={LEARNING_ROUTES.saved}
              empty={emptyFor(id)}
            />
          </PillTabPanel>
        ))}
        <PillTabPanel value="questions">
          <SavedQuestionList items={questions} />
        </PillTabPanel>
        <PillTabPanel value="topics">
          <SavedTopicList items={topics} />
        </PillTabPanel>
      </PillTabs>
    </div>
  );
}
