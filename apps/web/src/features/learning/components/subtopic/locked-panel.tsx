import { Lock } from 'lucide-react';

import { LinkButton } from '@/components/common/link-button';
import { t } from '@/locales';

import { LEARNING_ROUTES } from '../../utils/paths';

/**
 * Показується замість матеріалів і тестів підтеми, до якої в студента немає доступу. Поки що доступ
 * дає адмін, тож клікнути нема на що, окрім дороги назад (кнопки оплати ще немає).
 */
export function LockedPanel({ subjectId }: { subjectId: string }) {
  const copy = t.learning.subtopic.locked;

  return (
    <div
      role="status"
      className="border-border bg-surface-raised rounded-base flex flex-col items-center gap-4 border border-dashed px-6 py-16 text-center"
    >
      <span className="bg-primary/10 text-primary flex size-16 items-center justify-center rounded-full">
        <Lock className="size-8" aria-hidden />
      </span>
      <h2 className="text-h3 text-foreground">{copy.title}</h2>
      <p className="text-body-md text-muted-foreground max-w-md">{copy.description}</p>
      <LinkButton href={LEARNING_ROUTES.subject(subjectId)} variant="secondary">
        {copy.backToSubject}
      </LinkButton>
    </div>
  );
}
