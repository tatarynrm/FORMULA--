import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

/** Обгортка ширини сторінки: відступи 16px на мобільних, 24px від md. На десктопі контент 1224px (Figma). */
export function Container({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('mx-auto w-full max-w-318 px-4 md:px-6', className)} {...props} />;
}
