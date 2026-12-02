import { fileUrl } from '@/lib/files';
import { cn } from '@/lib/utils';

interface FileImageProps {
  /** Id завантаженого зображення (purpose `image` або `avatar`). */
  fileId: string;
  alt: string;
  className?: string;
}

/**
 * Картинка з нашого файлового сховища (зображення питань, варіантів, аватари). Навмисно
 * використано звичайний `<img>`: файлу потрібна cookie сесії, а оптимізатор зображень Next.js
 * тягне віддалені картинки без cookie. Завжди давай змістовний `alt` (або `""` для суто декоративних).
 */
export function FileImage({ fileId, alt, className }: FileImageProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- see the comment above
    <img
      src={fileUrl(fileId)}
      alt={alt}
      loading="lazy"
      decoding="async"
      // `self-start`: у flex-колонці картинка має зберігати власну ширину, а не розтягуватись на всю картку.
      className={cn('h-auto w-auto max-w-full self-start object-contain', className)}
    />
  );
}
