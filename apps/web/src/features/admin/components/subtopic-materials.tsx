'use client';

import {
  type AdminSubtopic,
  type Material,
  type MaterialKind,
  UPLOADS,
  VIDEO_UPLOAD,
} from '@formula/shared';
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Play,
  Trash2,
  Upload,
  Video,
  SquarePen,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { DragHandle } from '@/components/common/sortable/drag-handle';
import { SortableList } from '@/components/common/sortable/sortable-list';
import { Button, buttonVariants } from '@/components/ui/button';
import { FileUploadButton } from '@/features/files/components/file-upload-button';
import { VideoPreviewDialog } from '@/features/video/components/video-preview-dialog';
import { VideoStatusBadge } from '@/features/video/components/video-status-badge';
import { VideoUploadPanel } from '@/features/video/components/video-upload-panel';
import { useVideoSettings } from '@/features/video/hooks/use-video';
import { useVideoUpload } from '@/features/video/hooks/use-video-upload';
import { formatClock } from '@/features/video/utils/format';
import { fileUrl, formatFileSize } from '@/lib/files';
import { format } from '@/lib/format';
import { t } from '@/locales';

import { useActionNotice } from '../hooks/use-action-notice';
import { invalidateContent } from '../hooks/query-keys';
import { useSubtopicMutations } from '../hooks/use-subtopic';
import { ConfirmDialog } from './confirm-dialog';
import { ErrorNotice } from './error-notice';
import { SectionCard } from './section-card';
import { TextFieldDialog } from './text-field-dialog';

const EXCEL_TYPES: readonly string[] = [
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

function materialIcon(material: Material): LucideIcon {
  if (material.kind === 'video') return Video;
  return material.source === 'file' && EXCEL_TYPES.includes(material.mimeType)
    ? FileSpreadsheet
    : FileText;
}

/** «lesson.final.mp4» -> «lesson.final»: ім'я файлу годиться як перший заголовок. */
function stripExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

function extensionLabel(fileName: string): string | null {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 && dot < fileName.length - 1 ? fileName.slice(dot + 1).toUpperCase() : null;
}

/** Рядок під назвою матеріалу: тип і те, що відомо про файл чи відео. */
function detailsOf(material: Material, kindLabel: string): string {
  if (material.source === 'stream') {
    const { durationSeconds, sizeBytes } = material.video;
    return [
      kindLabel,
      durationSeconds ? formatClock(durationSeconds) : null,
      sizeBytes ? formatFileSize(sizeBytes) : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  return [
    kindLabel,
    extensionLabel(material.fileName),
    formatFileSize(material.sizeBytes),
    material.fileName,
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Відео та документи (PDF, Word, Excel) підтеми. Відео йде з браузера прямо в Bunny Stream
 * зі смугою завантаження, далі має свій статус (завантажується, обробляється, готове).
 * Якщо на сервері нема ключів Bunny, відео вантажиться звичайним файлом, як документ.
 */
export function SubtopicMaterials({ subtopic }: { subtopic: AdminSubtopic }) {
  const copy = t.adminContent.subtopicEditor.materials;
  const { addMaterial, renameMaterial, removeMaterial, reorderMaterials } = useSubtopicMutations(
    subtopic.id,
  );
  const { notice, run } = useActionNotice();
  const [renaming, setRenaming] = useState<Material | null>(null);
  const [toDelete, setToDelete] = useState<Material | null>(null);
  const [watching, setWatching] = useState<Material | null>(null);

  const queryClient = useQueryClient();
  const settings = useVideoSettings();
  const streaming = settings.data?.enabled === true;
  const refreshList = useCallback(() => void invalidateContent(queryClient), [queryClient]);
  const upload = useVideoUpload({
    subtopicId: subtopic.id,
    maxBytes: settings.data?.maxBytes ?? 0,
    onStarted: refreshList,
    onFinished: refreshList,
    removeMaterial: (id) => removeMaterial.mutateAsync(id),
  });
  const videoInput = useRef<HTMLInputElement>(null);

  function attach(kind: MaterialKind, file: { id: string; name: string }) {
    void run(
      () => addMaterial.mutateAsync({ kind, title: stripExtension(file.name), fileId: file.id }),
      copy.addError,
    );
  }

  return (
    <SectionCard
      title={copy.title}
      description={
        streaming
          ? `${format(t.video.upload.hint, { max: formatFileSize(settings.data?.maxBytes ?? 0) })} ${format(copy.documentHint, { document: formatFileSize(UPLOADS.document.maxBytes) })}`
          : format(copy.hint, {
              video: formatFileSize(UPLOADS.video.maxBytes),
              document: formatFileSize(UPLOADS.document.maxBytes),
            })
      }
      actions={
        <>
          {streaming ? (
            <>
              <input
                ref={videoInput}
                type="file"
                accept={[...(settings.data?.mimeTypes ?? []), ...VIDEO_UPLOAD.extensions].join(',')}
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void upload.start(file);
                  // щоб можна було вибрати той самий файл ще раз
                  event.target.value = '';
                }}
              />
              <Button
                type="button"
                variant="secondary"
                disabled={upload.active}
                onClick={() => videoInput.current?.click()}
              >
                <Upload />
                {t.video.upload.button}
              </Button>
            </>
          ) : (
            <FileUploadButton
              purpose="video"
              disabled={addMaterial.isPending || settings.isPending}
              onUploaded={(file) => attach('video', file)}
            >
              <Upload />
              {copy.uploadVideo}
            </FileUploadButton>
          )}
          <FileUploadButton
            purpose="document"
            disabled={addMaterial.isPending}
            onUploaded={(file) => attach('document', file)}
          >
            <Upload />
            {copy.uploadDocument}
          </FileUploadButton>
        </>
      }
    >
      <ErrorNotice message={notice} />
      <VideoUploadPanel
        state={upload.state}
        onCancel={() => void upload.cancel()}
        onDismiss={upload.reset}
      />
      {settings.isSuccess && !streaming ? (
        <p className="text-body-xs text-muted-foreground">{t.video.upload.notSetUp}</p>
      ) : null}
      {addMaterial.isPending ? (
        <p role="status" className="text-body-sm text-text-secondary">
          {copy.adding}
        </p>
      ) : null}

      {subtopic.materials.length === 0 ? (
        <div className="border-border bg-background rounded-2xl border border-dashed px-6 py-8 text-center">
          <p className="text-body-md text-foreground font-semibold">{copy.empty}</p>
          <p className="text-body-sm text-muted-foreground mt-1">{copy.emptyHint}</p>
        </div>
      ) : (
        <SortableList
          as="ul"
          items={subtopic.materials}
          className="flex flex-col gap-2"
          overlayClassName="rounded-2xl"
          aria-label={copy.title}
          getLabel={(material) => material.title}
          onReorder={(ids) =>
            run(() => reorderMaterials.mutateAsync(ids), t.adminContent.common.reorderError)
          }
          renderItem={(material) => {
            const Icon = materialIcon(material);
            const isVideo = material.kind === 'video';

            return (
              <div className="bg-secondary border-input flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border p-4">
                <div className="flex shrink-0 items-center gap-2">
                  <DragHandle />
                  <span className="bg-surface-raised text-primary flex size-10 shrink-0 items-center justify-center rounded-xl">
                    <Icon className="size-5" aria-hidden />
                  </span>
                </div>

                <div className="flex min-w-0 flex-1 basis-48 flex-col gap-0.5">
                  <p className="text-body-md text-foreground font-semibold wrap-anywhere">
                    {material.title}
                  </p>
                  <p className="text-body-sm text-muted-foreground wrap-anywhere">
                    {detailsOf(material, copy.kinds[material.kind])}
                  </p>
                  <Button
                    type="button"
                    variant={material.isFree ? 'secondary' : 'ghost'}
                    size="sm"
                    disabled={renameMaterial.isPending}
                    onClick={() =>
                      void run(
                        () =>
                          renameMaterial.mutateAsync({
                            id: material.id,
                            title: material.title,
                            isFree: !material.isFree,
                          }),
                        copy.renameError,
                      )
                    }
                  >
                    {material.isFree ? 'Безкоштовний доступ' : 'Платний доступ'}
                  </Button>
                  {material.source === 'stream' && material.video.status !== 'ready' ? (
                    <p className="text-body-xs text-muted-foreground">
                      {
                        t.video.admin[
                          material.video.status === 'failed'
                            ? 'failedHint'
                            : material.video.status === 'uploading'
                              ? 'uploadingHint'
                              : 'processingHint'
                        ]
                      }
                    </p>
                  ) : null}
                </div>
                {material.source === 'stream' ? <VideoStatusBadge video={material.video} /> : null}

                <div className="ml-auto flex items-center gap-1">
                  {material.source === 'stream' ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={material.video.status !== 'ready'}
                      onClick={() => setWatching(material)}
                    >
                      <Play />
                      {t.video.admin.preview}
                    </Button>
                  ) : (
                    // Звичайне посилання: api віддає сам файл (відео стрімиться, документ завантажується).
                    <a
                      href={fileUrl(material.fileId)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                    >
                      {isVideo ? <ExternalLink /> : <Download />}
                      {isVideo ? copy.open : copy.download}
                    </a>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`${copy.rename}: ${material.title}`}
                    title={copy.rename}
                    onClick={() => setRenaming(material)}
                  >
                    <SquarePen />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`${copy.delete}: ${material.title}`}
                    title={copy.delete}
                    onClick={() => setToDelete(material)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            );
          }}
        />
      )}

      {watching ? (
        <VideoPreviewDialog
          materialId={watching.id}
          title={watching.title}
          onClose={() => setWatching(null)}
        />
      ) : null}

      {renaming ? (
        <TextFieldDialog
          title={copy.renameTitle}
          label={copy.renameLabel}
          initialValue={renaming.title}
          submitLabel={t.adminContent.common.save}
          errorFallback={copy.renameError}
          onSubmit={(title) => renameMaterial.mutateAsync({ id: renaming.id, title })}
          onClose={() => setRenaming(null)}
        />
      ) : null}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
        title={copy.deleteTitle}
        description={format(copy.deleteDescription, { title: toDelete?.title ?? '' })}
        confirmLabel={t.adminContent.common.delete}
        onConfirm={() => {
          if (toDelete) void run(() => removeMaterial.mutateAsync(toDelete.id), copy.deleteError);
        }}
      />
    </SectionCard>
  );
}
