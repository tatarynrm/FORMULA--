'use client';

import { Bookmark } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

import { studyApi } from '../api/study-api';
import { useSavedMutation, useSavedOverview } from '../hooks/use-study';
import { SaveDialog } from './save-dialog';

/** The bookmark of one question (during a test and in its result). */
export function SaveQuestionButton({ questionId }: { questionId: string }) {
  const copy = t.learning.study;
  const overview = useSavedOverview();
  const change = useSavedMutation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const saved = overview.data?.questions.some((item) => item.questionId === questionId) ?? false;
  const label = saved ? copy.unsaveQuestion : copy.saveQuestion;

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-pressed={saved}
        aria-label={copy.saveQuestion}
        title={label}
        disabled={overview.isPending || change.isPending}
        onClick={() => {
          if (saved) change.mutate(() => studyApi.removeQuestion(questionId));
          else setDialogOpen(true);
        }}
        className="text-text-secondary shrink-0"
      >
        <Bookmark className={cn(saved && 'fill-primary text-primary')} aria-hidden />
      </Button>
      <SaveDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSave={(folder) => change.mutateAsync(() => studyApi.saveQuestion(questionId, folder))}
      />
    </>
  );
}

/** "Зберегти тему" on the bases list, once a subject and a topic are chosen. */
export function SaveTopicButton({ subject, topic }: { subject: string; topic: string }) {
  const copy = t.learning.study;
  const overview = useSavedOverview();
  const change = useSavedMutation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const saved = overview.data?.topics.find(
    (item) => item.subject === subject && item.topic === topic,
  );

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className="self-start"
        aria-pressed={saved !== undefined}
        disabled={overview.isPending || change.isPending}
        onClick={() => {
          if (saved) change.mutate(() => studyApi.removeTopic(saved.id));
          else setDialogOpen(true);
        }}
      >
        <Bookmark className={cn(saved && 'fill-primary text-primary')} aria-hidden />
        {saved ? copy.unsaveTopic : copy.saveTopic}
      </Button>
      <SaveDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSave={(folder) => change.mutateAsync(() => studyApi.saveTopic(subject, topic, folder))}
      />
    </>
  );
}
