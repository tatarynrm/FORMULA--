import { cn } from '@/lib/utils';

interface ErrorNoticeProps {
  /** Нічого не рендериться, поки немає повідомлення. */
  message: string | null | undefined;
  className?: string;
}

/** Рядок помилки в потоці. `role="alert"` змушує скрінрідери озвучити його, коли він з'являється. */
export function ErrorNotice({ message, className }: ErrorNoticeProps) {
  if (!message) return null;

  return (
    <p
      role="alert"
      className={cn(
        'bg-input-error-bg border-input-error-border text-input-error-text text-body-sm rounded-2xl border px-4 py-3',
        className,
      )}
    >
      {message}
    </p>
  );
}
