import { t } from '@/locales';

/** Помітний індикатор "є незбережені зміни" поруч із кнопкою збереження. */
export function UnsavedBadge() {
  return (
    <span className="text-body-sm text-text-secondary flex items-center gap-2" role="status">
      <span className="bg-primary size-2.5 rounded-full" aria-hidden />
      {t.adminContent.unsaved.badge}
    </span>
  );
}
