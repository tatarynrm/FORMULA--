'use client';

/* eslint-disable @next/next/no-img-element -- Public media comes from authenticated API redirects. */

import Image from 'next/image';
import { useState } from 'react';

import { CustomVideoPlayer } from '@/components/common/custom-video-player';
import { FxCard } from '@/components/fx/fx-card';
import { siteMediaUrl } from '@/lib/files';
import { t } from '@/locales';

import type { SiteContent } from '@formula/shared';

type TrialLesson = SiteContent['trialLessons']['items'][number];

function durationLabel(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  if (minutes === 0) return `${remainder} с`;
  return remainder === 0 ? `${minutes} хв.` : `${minutes} хв ${remainder} с`;
}

function PlayButton({ videoUrl, title }: { videoUrl: string; title: string }) {
  const label = `${t.landing.trialLessons.play}: ${title}`;
  const icon = <Image src="/landing/icon-play.svg" alt="" width={24} height={24} unoptimized />;
  const className =
    'bg-primary hover:bg-primary-hover fx-pulse relative z-10 flex items-center justify-center rounded-full p-5 transition-colors';

  return videoUrl ? (
    <a
      href={videoUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className={className}
    >
      {icon}
    </a>
  ) : (
    <span aria-label={label} className={className}>
      {icon}
    </span>
  );
}

export function TrialLessonCard({ item }: { item: TrialLesson }) {
  const [videoDuration, setVideoDuration] = useState(0);
  const autoDuration = item.durationMode !== 'manual';
  const duration = autoDuration
    ? videoDuration > 0
      ? durationLabel(videoDuration)
      : item.videoFileId
        ? '…'
        : item.duration
    : item.duration;

  const frame = 'relative flex h-62.5 items-center justify-center overflow-hidden rounded-2xl';
  const durationBadge = duration ? (
    <span className="bg-primary text-primary-foreground text-body-sm pointer-events-none absolute top-4 right-4 z-30 rounded-3xl px-4 py-1.5 font-medium shadow-sm">
      {duration}
    </span>
  ) : null;

  return (
    <article className="flex snap-start flex-col gap-4">
      {item.videoFileId ? (
        // Відео без нахилу й підсвітки картки: інакше вони лягають поверх кадру.
        <div className={`${frame} bg-black`}>
          <CustomVideoPlayer
            src={siteMediaUrl(item.videoFileId)}
            poster={item.posterFileId ? siteMediaUrl(item.posterFileId) : undefined}
            title={item.title}
            onDurationChange={setVideoDuration}
            className="absolute inset-0 size-full rounded-[inherit]"
          />
          {durationBadge}
        </div>
      ) : (
        <FxCard as="div" tilt={3} className={`fx-slot ${frame}`}>
          {item.posterFileId ? (
            <img
              src={siteMediaUrl(item.posterFileId)}
              alt=""
              className="absolute inset-0 size-full object-cover"
            />
          ) : null}
          <PlayButton videoUrl={item.videoUrl} title={item.title} />
          {durationBadge}
        </FxCard>
      )}
      <div className="flex flex-col gap-2">
        <h3 className="text-h3 text-foreground">{item.title}</h3>
        <p className="text-body-md text-text-secondary whitespace-pre-line">{item.description}</p>
      </div>
    </article>
  );
}
