'use client';

import { Maximize, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { type RefObject, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

export function formatVideoTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const remainder = whole % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
    : `${minutes}:${String(remainder).padStart(2, '0')}`;
}

interface CustomVideoPlayerProps {
  src: string;
  title: string;
  poster?: string;
  className?: string;
  videoRef?: RefObject<HTMLVideoElement | null>;
  onError?: () => void;
  onLoadedMetadata?: () => void;
  onDurationChange?: (durationSeconds: number) => void;
}

/** Простий власний плеєр. Приховує системну кнопку завантаження, але не є DRM-захистом. */
export function CustomVideoPlayer({
  src,
  title,
  poster,
  className,
  videoRef: forwardedRef,
  onError,
  onLoadedMetadata,
  onDurationChange,
}: CustomVideoPlayerProps) {
  const localRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = forwardedRef ?? localRef;
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);

  function togglePlayback() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
  }

  function seek(value: string) {
    const video = videoRef.current;
    if (!video) return;
    const next = Number(value);
    video.currentTime = (next / 1000) * (Number.isFinite(video.duration) ? video.duration : 0);
    setCurrentTime(video.currentTime);
  }

  async function toggleFullscreen() {
    const container = containerRef.current;
    if (!container) return;
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
    else await container.requestFullscreen?.().catch(() => undefined);
  }

  const percentage = duration > 0 ? Math.min(1000, Math.round((currentTime / duration) * 1000)) : 0;

  return (
    <div
      ref={containerRef}
      className={cn('group/video relative isolate overflow-hidden bg-black text-white', className)}
      onContextMenu={(event) => event.preventDefault()}
    >
      <video
        ref={videoRef}
        key={src}
        src={src}
        poster={poster}
        playsInline
        preload="metadata"
        controls={false}
        controlsList="nodownload noplaybackrate noremoteplayback"
        disablePictureInPicture
        aria-label={title}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => {
          setPlaying(false);
          setCurrentTime(event.currentTarget.currentTime);
          const seconds = Number.isFinite(event.currentTarget.duration)
            ? event.currentTarget.duration
            : 0;
          setDuration(seconds);
          onDurationChange?.(seconds);
          onLoadedMetadata?.();
        }}
        onDurationChange={(event) => {
          const seconds = Number.isFinite(event.currentTarget.duration)
            ? event.currentTarget.duration
            : 0;
          setDuration(seconds);
          onDurationChange?.(seconds);
        }}
        onError={onError}
        className="absolute inset-0 size-full object-contain"
      >
        Ваш браузер не підтримує відтворення відео.
      </video>

      {!playing ? (
        <button
          type="button"
          aria-label={`Відтворити: ${title}`}
          onClick={togglePlayback}
          className="bg-primary absolute inset-0 z-10 m-auto flex size-16 items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <Play className="ml-1 size-7 fill-current" />
        </button>
      ) : null}

      <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2 bg-gradient-to-t from-black/85 to-transparent px-3 pt-10 pb-3 opacity-100 transition-opacity md:opacity-0 md:group-focus-within/video:opacity-100 md:group-hover/video:opacity-100">
        <input
          type="range"
          min={0}
          max={1000}
          value={percentage}
          aria-label="Перемотати відео"
          onChange={(event) => seek(event.target.value)}
          className="accent-primary h-1 w-full cursor-pointer"
        />
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlayback}
            aria-label={playing ? 'Пауза' : 'Відтворити'}
            className="rounded p-1 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
          >
            {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
          </button>
          <span className="text-xs tabular-nums" aria-live="off">
            {formatVideoTime(currentTime)} / {formatVideoTime(duration)}
          </span>
          <span className="flex-1" />
          <button
            type="button"
            onClick={() => {
              const video = videoRef.current;
              if (!video) return;
              video.muted = !video.muted;
              setMuted(video.muted);
            }}
            aria-label={muted ? 'Увімкнути звук' : 'Вимкнути звук'}
            className="rounded p-1 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
          >
            {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label="На весь екран"
            className="rounded p-1 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
          >
            <Maximize className="size-5" />
          </button>
        </div>
      </div>
      <span className="sr-only">{title}</span>
    </div>
  );
}
