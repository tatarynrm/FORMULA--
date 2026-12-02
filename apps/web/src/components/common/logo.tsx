import Image from 'next/image';
import Link from 'next/link';

import { cn } from '@/lib/utils';
import { t } from '@/locales';

interface LogoProps {
  href?: string;
  /** `lg` це варіант для футера, `xl` для сайдбару дашборда. */
  size?: 'md' | 'lg' | 'xl';
  /**
   * Той самий логотип зі світловим «електричним струмом», що біжить зв'язками (SVG зі своєю
   * CSS-анімацією; сама зупиняється, коли відвідувач просить менше руху). Використовується на
   * публічних сторінках; кабінет і адмінка лишають статичний логотип.
   */
  animated?: boolean;
  className?: string;
}

const LOGO_SRC = {
  still: { default: '/landing/logo.svg', footer: '/landing/logo-footer.svg' },
  animated: { default: '/landing/logo-live.svg', footer: '/landing/logo-footer-live.svg' },
} as const;

export function Logo({ href = '/', size = 'md', animated = false, className }: LogoProps) {
  const variant = animated ? LOGO_SRC.animated : LOGO_SRC.still;

  return (
    <Link
      href={href}
      className={cn('inline-flex items-center', size === 'xl' ? 'gap-3.5' : 'gap-3', className)}
    >
      <Image
        src={size === 'lg' ? variant.footer : variant.default}
        alt=""
        // Анімовані файли мають по 4 px порожнього поля з кожного боку, щоб сяйво крайніх сердець не
        // обрізалось межами картинки; від'ємний margin повертає це поле назад.
        width={animated ? 52 : 44}
        height={animated ? 41 : 33}
        unoptimized
        priority={size !== 'lg'}
        // `xl` масштабує логотип до висоти 40 px (x1.21), тож його коробка й margin, що повертає
        // padding, теж масштабуються: 41 одиниця = 3.1 rem, 4 одиниці = 0.3 rem.
        className={cn(
          size === 'xl' && (animated ? 'h-[3.1rem] w-auto' : 'h-10 w-auto'),
          animated && (size === 'xl' ? '-m-[0.3rem]' : '-m-1'),
        )}
      />
      <span
        className={cn(
          'text-foreground',
          size === 'md' && 'text-h3',
          size === 'lg' && 'text-body-xl font-semibold',
          size === 'xl' && 'text-body-xl font-bold',
        )}
      >
        {t.brand.name}
      </span>
    </Link>
  );
}
