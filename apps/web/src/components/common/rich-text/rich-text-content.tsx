import { cn } from '@/lib/utils';

interface RichTextContentProps {
  /** HTML, який api уже санітизувало при збереженні. */
  html: string;
  className?: string;
}

/**
 * Показує rich text з редактора. HTML приходить з api, яке перед збереженням вирізає все, крім
 * форматування, тож рендерити його як html безпечно. Ніколи не передавай сюди ввід користувача,
 * що не пройшов через api.
 */
export function RichTextContent({ html, className }: RichTextContentProps) {
  return <div className={cn('rich-text', className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
