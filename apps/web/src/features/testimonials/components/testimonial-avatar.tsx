import { cn } from '@/lib/utils';
import { testimonialAvatarUrl } from '@/lib/files';

interface TestimonialAvatarProps {
  /** Використовується для літери, коли картинки немає. */
  name: string;
  /** Id опублікованого відгуку, автор якого має картинку; `null` показує літеру. */
  testimonialId?: string | null;
  className?: string;
}

/**
 * Кругла картинка автора на лендінгу: фото профілю, якщо автор зареєстрований і має його, інакше
 * перша літера на брендовому кольорі. Свідомо звичайний `<img>`: його віддає наш api, і воно
 * має працювати для відвідувачів, які не увійшли.
 */
export function TestimonialAvatar({ name, testimonialId, className }: TestimonialAvatarProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'bg-primary text-primary-foreground text-body-md flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full font-bold',
        className,
      )}
    >
      {testimonialId ? (
        // eslint-disable-next-line @next/next/no-img-element -- served by our api, not by the Next.js image optimizer
        <img
          src={testimonialAvatarUrl(testimonialId)}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
        />
      ) : (
        name.charAt(0).toUpperCase()
      )}
    </span>
  );
}
