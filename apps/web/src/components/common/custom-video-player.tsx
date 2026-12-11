'use client';

import { Maximize, Minimize, Pause, Play, Volume1, Volume2, VolumeX } from 'lucide-react';
import { type RefObject, useEffect, useId, useRef, useState } from 'react';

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

/** На iPhone гучність міняється лише кнопками телефона: присвоєння volume там нічого не робить. */
function canSetVolume(video: HTMLVideoElement): boolean {
  const before = video.volume;
  const probe = before === 0.5 ? 0.4 : 0.5;
  video.volume = probe;
  const works = video.volume === probe;
  video.volume = before;
  return works;
}

const CONTROL = 'rounded p-1 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white';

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

/**
 * Простий власний плеєр: пауза, перемотування, гучність і повний екран (кнопкою або подвійним
 * кліком по відео). Приховує системну кнопку завантаження, але не є DRM-захистом.
 */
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
  const playbackRateId = useId();
  const videoRef = forwardedRef ?? localRef;
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [volumeAvailable, setVolumeAvailable] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);

  // З повного екрана виходять і клавішею Esc, тож стан беремо з події браузера.
  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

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

  function changeVolume(value: string) {
    const video = videoRef.current;
    if (!video) return;
    const next = Number(value) / 100;
    video.volume = next;
    video.muted = next === 0;
  }

  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    const silent = video.muted || video.volume === 0;
    video.muted = !silent;
    // Увімкнули звук, а повзунок на нулі: ставимо половину, інакше нічого не зміниться.
    if (silent && video.volume === 0) video.volume = 0.5;
  }

  async function toggleFullscreen() {
    const container = containerRef.current;
    if (!container) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => undefined);
    } else if (container.requestFullscreen) {
      await container.requestFullscreen().catch(() => undefined);
    } else {
      // iPhone вміє розгортати лише сам елемент video.
      (
        videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null
      )?.webkitEnterFullscreen?.();
    }
  }

  const percentage = duration > 0 ? Math.min(1000, Math.round((currentTime / duration) * 1000)) : 0;
  const level = muted ? 0 : Math.round(volume * 100);
  const VolumeIcon = level === 0 ? VolumeX : level < 50 ? Volume1 : Volume2;

  return (
    <div
      ref={containerRef}
      className={cn(
        'group/video relative isolate overflow-hidden bg-black text-white [&:fullscreen]:rounded-none',
        className,
      )}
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
        onDoubleClick={() => void toggleFullscreen()}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onVolumeChange={(event) => {
          setVolume(event.currentTarget.volume);
          setMuted(event.currentTarget.muted);
        }}
        onRateChange={(event) => setPlaybackRate(event.currentTarget.playbackRate)}
        onLoadedMetadata={(event) => {
          const video = event.currentTarget;
          const available = canSetVolume(video);
          setVolumeAvailable(available);
          // Нове відео (наприклад, після оновлення сесії) не має скидати обрану гучність.
          if (available) video.volume = volume;
          video.muted = muted;
          setPlaying(false);
          setCurrentTime(video.currentTime);
          const seconds = Number.isFinite(video.duration) ? video.duration : 0;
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
        // touch-manipulation прибирає зум подвійним дотиком, щоб на телефоні спрацював повний екран.
        className="absolute inset-0 size-full touch-manipulation object-contain"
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
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={togglePlayback}
            aria-label={playing ? 'Пауза' : 'Відтворити'}
            className={CONTROL}
          >
            {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
          </button>
          <span className="text-xs whitespace-nowrap tabular-nums" aria-live="off">
            {formatVideoTime(currentTime)} / {formatVideoTime(duration)}
          </span>
          <span className="flex-1" />
          <label className="sr-only" htmlFor={playbackRateId}>
            Швидкість відтворення
          </label>
          <select
            id={playbackRateId}
            aria-label="Швидкість відтворення"
            value={playbackRate}
            onChange={(event) => {
              const rate = Number(event.target.value);
              if (videoRef.current) videoRef.current.playbackRate = rate;
              setPlaybackRate(rate);
            }}
            className="rounded bg-black/30 px-1.5 py-1 text-xs text-white focus-visible:outline-2 focus-visible:outline-white"
          >
            {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((rate) => (
              <option key={rate} value={rate} className="bg-black text-white">
                {rate}×
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={level === 0 ? 'Увімкнути звук' : 'Вимкнути звук'}
            className={CONTROL}
          >
            <VolumeIcon className="size-5" />
          </button>
          {volumeAvailable ? (
            <input
              type="range"
              min={0}
              max={100}
              value={level}
              aria-label="Гучність"
              aria-valuetext={`${level}%`}
              onChange={(event) => changeVolume(event.target.value)}
              className="accent-primary h-1 w-16 min-w-0 cursor-pointer sm:w-24"
            />
          ) : null}
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={fullscreen ? 'Згорнути' : 'На весь екран'}
            title={fullscreen ? 'Згорнути' : 'На весь екран'}
            className={CONTROL}
          >
            {fullscreen ? <Minimize className="size-5" /> : <Maximize className="size-5" />}
          </button>
        </div>
      </div>
      <span className="sr-only">{title}</span>
    </div>
  );
}
