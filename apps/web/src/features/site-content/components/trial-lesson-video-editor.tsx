'use client';

/* eslint-disable @next/next/no-img-element -- Preview is served by the authenticated API. */

import { UPLOADS } from '@formula/shared';
import { Camera, Loader2, Trash2, Upload } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FileUploadButton } from '@/features/files/components/file-upload-button';
import { formatFileSize, fileUrl } from '@/lib/files';

import { uploadFile } from '../../files/api/upload-file';

interface TrialLessonVideoEditorProps {
  videoFileId: string;
  posterFileId: string;
  durationMode: 'auto' | 'manual';
  duration: string;
  onChange: (value: {
    videoFileId: string;
    posterFileId: string;
    durationMode: 'auto' | 'manual';
    duration: string;
  }) => void;
}

export function TrialLessonVideoEditor({
  videoFileId,
  posterFileId,
  durationMode,
  duration,
  onChange,
}: TrialLessonVideoEditorProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [objectUrl, setObjectUrl] = useState('');
  const [videoReady, setVideoReady] = useState(false);
  const [progress, setProgress] = useState<{ kind: 'video' | 'poster'; percent: number } | null>(
    null,
  );
  const [error, setError] = useState('');
  const busy = progress !== null;

  useEffect(() => {
    if (!objectUrl) return;
    return () => URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);

  function update(patch: Partial<TrialLessonVideoEditorProps>) {
    onChange({ videoFileId, posterFileId, durationMode, duration, ...patch });
  }

  function chooseVideo(file?: File) {
    setError('');
    if (!file) return;
    if (!(UPLOADS['site-video'].mimeTypes as readonly string[]).includes(file.type)) {
      setError('Оберіть MP4, WebM або MOV.');
      return;
    }
    if (file.size > UPLOADS['site-video'].maxBytes) {
      setError(`Відео має бути не більше ${formatFileSize(UPLOADS['site-video'].maxBytes)}.`);
      return;
    }
    setSelectedFile(file);
    setVideoReady(false);
    setObjectUrl(URL.createObjectURL(file));
  }

  async function uploadVideo() {
    if (!selectedFile || busy) return;
    setError('');
    setProgress({ kind: 'video', percent: 0 });
    try {
      const uploaded = await uploadFile({
        file: selectedFile,
        purpose: 'site-video',
        onProgress: (percent) => setProgress({ kind: 'video', percent }),
      });
      update({ videoFileId: uploaded.id });
      setSelectedFile(null);
      setObjectUrl('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не вдалося завантажити відео.');
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function captureFrame() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || busy) return;
    setError('');
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1600 / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext('2d');
    if (!context) {
      setError('Браузер не зміг підготувати кадр.');
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.88),
    );
    if (!blob) {
      setError('Не вдалося створити зображення кадру.');
      return;
    }
    const name = `lesson-preview-${Date.now()}.jpg`;
    setProgress({ kind: 'poster', percent: 0 });
    try {
      const uploaded = await uploadFile({
        file: new File([blob], name, { type: 'image/jpeg' }),
        purpose: 'site-image',
        onProgress: (percent) => setProgress({ kind: 'poster', percent }),
      });
      update({ posterFileId: uploaded.id });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не вдалося зберегти кадр.');
    } finally {
      setProgress(null);
    }
  }

  const videoSource = objectUrl || (videoFileId ? fileUrl(videoFileId) : '');

  return (
    <div className="border-border bg-surface-raised flex flex-col gap-4 rounded-2xl border p-4">
      <div className="flex flex-col gap-1">
        <p className="text-body-sm text-foreground font-semibold">Відео та його прев’ю</p>
        <p className="text-body-xs text-muted-foreground">
          Обери кадр у відео й збережи його або завантаж окреме фото. Саме фото буде заставкою до
          натискання «Грати».
        </p>
      </div>

      {videoSource ? (
        <video
          ref={videoRef}
          key={videoSource}
          src={videoSource}
          controls
          playsInline
          preload="metadata"
          onLoadedMetadata={() => setVideoReady(true)}
          className="bg-foreground max-h-72 w-full rounded-xl"
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept={UPLOADS['site-video'].mimeTypes.join(',')}
          hidden
          onChange={(event) => chooseVideo(event.currentTarget.files?.[0])}
        />
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          <Upload />
          {videoFileId ? 'Вибрати інше відео' : 'Вибрати відео'}
        </Button>
        {selectedFile ? (
          <Button type="button" disabled={busy} onClick={() => void uploadVideo()}>
            <Upload />
            Завантажити відео
          </Button>
        ) : null}
        {selectedFile && videoReady ? (
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => void captureFrame()}
          >
            <Camera />
            Зберегти поточний кадр
          </Button>
        ) : null}
      </div>

      {selectedFile ? (
        <p className="text-body-xs text-muted-foreground">
          {selectedFile.name} · {formatFileSize(selectedFile.size)}
        </p>
      ) : null}
      {busy ? (
        <p role="status" className="text-body-sm text-text-secondary flex items-center gap-2">
          <Loader2 className="size-4 animate-spin" />
          {progress.kind === 'video' ? 'Завантаження відео' : 'Збереження прев’ю'}:{' '}
          {progress.percent}%
        </p>
      ) : null}

      <div className="border-border flex flex-col gap-3 border-t pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-duration-mode`}>Тривалість уроку</Label>
            <p className="text-body-xs text-muted-foreground">
              Автоматично беремо точну тривалість із відеофайлу.
            </p>
          </div>
          <select
            id={`${id}-duration-mode`}
            value={durationMode}
            onChange={(event) =>
              update({ durationMode: event.target.value === 'manual' ? 'manual' : 'auto' })
            }
            className="border-input bg-background text-body-sm h-10 rounded-full border px-4"
          >
            <option value="auto">З відео (за замовчуванням)</option>
            <option value="manual">Вручну</option>
          </select>
        </div>
        {durationMode === 'manual' ? (
          <div className="max-w-xs">
            <Label htmlFor={`${id}-duration-manual`}>Підпис тривалості</Label>
            <Input
              id={`${id}-duration-manual`}
              value={duration}
              maxLength={20}
              placeholder="Наприклад: 33 хв."
              onChange={(event) => update({ duration: event.target.value })}
            />
          </div>
        ) : null}
      </div>

      <div className="border-border flex flex-col gap-3 border-t pt-4">
        <Label>Фото-прев’ю</Label>
        {posterFileId ? (
          <div className="flex items-start gap-3">
            <img
              src={fileUrl(posterFileId)}
              alt="Вибране прев’ю відео"
              className="aspect-video w-48 rounded-xl object-cover"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => update({ posterFileId: '' })}
            >
              <Trash2 />
              Прибрати фото
            </Button>
          </div>
        ) : (
          <p className="text-body-xs text-muted-foreground">
            Прев’ю не вибране: плеєр покаже відео.
          </p>
        )}
        <FileUploadButton
          purpose="site-image"
          variant="secondary"
          size="sm"
          disabled={busy}
          onUploaded={(file) => update({ posterFileId: file.id })}
        >
          <Upload />
          Завантажити фото-прев’ю
        </FileUploadButton>
      </div>

      {error ? (
        <p role="alert" className="text-body-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
