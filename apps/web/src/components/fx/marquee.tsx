import { cn } from '@/lib/utils';

function Hex() {
  return (
    <svg className="marquee-hex" viewBox="0 0 24 27" fill="currentColor" aria-hidden>
      <path d="M12 0 24 6.75v13.5L12 27 0 20.25V6.75z" />
    </svg>
  );
}

/**
 * Нескінченний рядок великих слів: чергуються суцільні й контурні. Це прикраса, яка повторює
 * слова з сусідніх блоків, тому її приховано від читалок з екрана.
 */
export function Marquee({ items, className }: { items: string[]; className?: string }) {
  if (items.length === 0) return null;

  const group = (key: string) => (
    <ul key={key} className="marquee-group">
      {items.map((item, index) => (
        <li key={index} className={cn('marquee-item', index % 2 === 1 && 'marquee-item--outline')}>
          {item}
          <Hex />
        </li>
      ))}
    </ul>
  );

  return (
    <div className={cn('marquee', className)} aria-hidden>
      <div className="marquee-track">
        {group('a')}
        {group('b')}
      </div>
    </div>
  );
}
