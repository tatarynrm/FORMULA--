import sanitizeHtml from 'sanitize-html';

/** Картинки у форматованому тексті можуть вести лише на наш endpoint файлів (відносний чи абсолютний). */
const OWN_FILE_URL = /^(https?:\/\/[^/\s]+)?\/api\/files\/[0-9a-f-]{36}$/i;

/**
 * Очищає HTML, написаний у редакторі форматованого тексту, перед збереженням (і подальшим рендером через
 * `dangerouslySetInnerHTML`). Лишається лише форматування, яке може створити редактор: без скриптів, стилів,
 * обробників подій і сторонніх картинок.
 */
export function sanitizeRichText(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      'p',
      'br',
      'hr',
      'strong',
      'b',
      'em',
      'i',
      'u',
      's',
      'sub',
      'sup',
      'mark',
      'code',
      'pre',
      'h2',
      'h3',
      'h4',
      'ul',
      'ol',
      'li',
      'blockquote',
      'a',
      'img',
      'span',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'width', 'height', 'data-align', 'data-width'],
      span: ['data-color', 'data-size'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesAppliedToAttributes: ['href'],
    transformTags: {
      img: (tagName, attributes) => {
        const clean = { ...attributes };
        if (!['left', 'center', 'right'].includes(clean['data-align'] ?? '')) {
          delete clean['data-align'];
        }
        if (!['30', '40', '50', '60', '70', '100'].includes(clean['data-width'] ?? '')) {
          delete clean['data-width'];
        }
        return { tagName, attribs: clean };
      },
      span: (tagName, attributes) => {
        const clean = { ...attributes };
        if (!['primary', 'blue', 'success', 'ink'].includes(clean['data-color'] ?? '')) {
          delete clean['data-color'];
        }
        if (!['small', 'large', 'xlarge'].includes(clean['data-size'] ?? '')) {
          delete clean['data-size'];
        }
        return { tagName, attribs: clean };
      },
      a: sanitizeHtml.simpleTransform('a', {
        target: '_blank',
        rel: 'noopener noreferrer nofollow',
      }),
    },
    exclusiveFilter: (frame) =>
      frame.tag === 'img' && !OWN_FILE_URL.test(frame.attribs['src'] ?? ''),
  });
}
