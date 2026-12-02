'use client';

import { type ReactNode, useState } from 'react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { t } from '@/locales';

import { TestimonialForm } from './testimonial-form';

/** Відкриває форму відгуку в модалці. `children` це кнопка, яка її відкриває. */
export function LeaveTestimonialDialog({ children }: { children: ReactNode }) {
  const copy = t.testimonials.form;
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.dialogTitle}</DialogTitle>
          <DialogDescription>{copy.dialogDescription}</DialogDescription>
        </DialogHeader>
        {/* Вміст розмонтується при закритті, тож наступне відкриття починається з чистої форми. */}
        <TestimonialForm onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
