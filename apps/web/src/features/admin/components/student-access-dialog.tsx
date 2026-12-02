'use client';

import type { AuthUser } from '@formula/shared';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { format } from '@/lib/format';
import { t } from '@/locales';

import { SubjectGrantsSection } from './student-access/subject-grants-section';
import { SubtopicGrantsSection } from './student-access/subtopic-grants-section';

interface StudentAccessDialogProps {
  student: AuthUser;
  onClose: () => void;
}

/**
 * Що саме може відкрити один студент: цілий предмет (усі підтеми, також додані пізніше) або окремі
 * підтеми. Безкоштовним підтемам доступ не потрібен. Монтуй лише поки відкрито.
 */
export function StudentAccessDialog({ student, onClose }: StudentAccessDialogProps) {
  const copy = t.adminContent.access;
  const fullName = `${student.name} ${student.surname}`.trim();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{format(copy.title, { name: fullName })}</DialogTitle>
          <DialogDescription>{copy.intro}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <SubjectGrantsSection userId={student.id} studentName={fullName} />
          <SubtopicGrantsSection userId={student.id} />
        </div>

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={onClose}>
            {copy.close}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
