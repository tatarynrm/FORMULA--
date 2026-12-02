import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

/**
 * Багаторядкове поле в стилі `Input` (біла поверхня, світла рамка, рожеве кільце фокуса). Спільний
 * shadcn `Textarea` не підігнаний під інпути Figma, тому форми адмінки використовують це поле. Воно росте
 * разом із вмістом у браузерах, що підтримують `field-sizing`.
 */
export function AdminTextarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'border-input bg-surface-raised text-body-md text-foreground placeholder:text-input-placeholder field-sizing-content min-h-24 w-full resize-y rounded-2xl border px-4 py-3 transition-colors outline-none',
        'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
        'aria-invalid:border-input-error-border aria-invalid:bg-input-error-bg',
        'disabled:border-input-disabled-border disabled:bg-input-disabled-bg disabled:text-input-disabled-text disabled:cursor-not-allowed',
        className,
      )}
      {...props}
    />
  );
}
