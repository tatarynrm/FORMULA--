import {
  SITE_SECTIONS,
  type SiteContent,
  findSiteSection,
  isSafeSiteLink,
  mergeSiteContent,
  validateSiteSection,
} from '@formula/shared';

const section = (key: string) => {
  const found = findSiteSection(key);
  if (!found) throw new Error(`No section ${key}`);
  return found;
};

describe('site content', () => {
  it.each([
    '#',
    '/#faq',
    '/register',
    'https://youtu.be/abc',
    'mailto:a@b.ua',
    'tel:+380501234567',
  ])('accepts the link %s', (link) => {
    expect(isSafeSiteLink(link)).toBe(true);
  });

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'data:text/html,<script>',
    '//evil.example',
    '/\\evil.example',
    'https://a b',
    'vbscript:x',
    'formula.ua',
  ])('refuses the link %s', (link) => {
    expect(isSafeSiteLink(link)).toBe(false);
  });

  it('trims texts and drops unknown fields', () => {
    const result = validateSiteSection(section('faq'), {
      title: '  Питання  ',
      extra: 'x',
      items: [{ question: ' Скільки? ', answer: 'Рядок 1\r\nРядок 2', admin: true }],
    });

    expect(result).toEqual({
      ok: true,
      value: {
        title: 'Питання',
        items: [{ question: 'Скільки?', answer: 'Рядок 1\nРядок 2' }],
      },
    });
  });

  it('points at the exact field that is wrong', () => {
    const result = validateSiteSection(section('faq'), {
      title: 'FAQ',
      items: [
        { question: 'А?', answer: 'Так' },
        { question: '   ', answer: 'x'.repeat(2001) },
      ],
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((error) => error.path)).toEqual([
        'items.1.question',
        'items.1.answer',
      ]);
    }
  });

  it('keeps the number of cards the design is drawn for', () => {
    const result = validateSiteSection(section('keyNumbers'), {
      items: [{ value: '5+', label: 'років' }],
    });

    expect(result.ok).toBe(false);
  });

  it('wants a key number to start with digits', () => {
    const items = ['500+', 'багато', '98%'].map((value) => ({ value, label: 'підпис' }));
    const result = validateSiteSection(section('keyNumbers'), { items });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.map((error) => error.path)).toEqual(['items.1.value']);
  });

  it('refuses a value that is not an object', () => {
    for (const data of [null, 'text', [1], 5]) {
      expect(validateSiteSection(section('hero'), data).ok).toBe(false);
    }
  });

  it('falls back to the default when a saved section no longer fits', () => {
    const defaults = {
      faq: { title: 'FAQ', items: [{ question: 'Так?', answer: 'Так' }] },
    } as SiteContent;

    expect(mergeSiteContent(defaults, { faq: { items: 'broken' } }).faq).toEqual(defaults.faq);
    // Частина, збережена до появи поля, лишає для цього поля стандартне значення.
    expect(
      mergeSiteContent(defaults, { faq: { items: [{ question: 'Ні?', answer: 'Ні' }] } }).faq,
    ).toEqual({ title: 'FAQ', items: [{ question: 'Ні?', answer: 'Ні' }] });
  });

  it('describes every section once', () => {
    const keys = SITE_SECTIONS.map((item) => item.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
