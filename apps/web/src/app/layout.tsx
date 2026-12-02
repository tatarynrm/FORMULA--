import type { Metadata, Viewport } from 'next';
import { DM_Sans, Onest } from 'next/font/google';
import type { ReactNode } from 'react';

import { env } from '@/lib/env';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { t } from '@/locales';
import { AppProviders } from '@/providers/app-providers';

import './globals.css';

// Шрифт з Figma. У DM Sans немає кирилиці, тому українську покриває Onest (схожий геометричний sans)
// через fallback-ланцюжок font-family у globals.css.
// TODO: синхронізувати з Figma (замінити Onest, якщо оберуть фірмовий шрифт із кирилицею).
const dmSans = DM_Sans({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const onest = Onest({
  subsets: ['cyrillic', 'cyrillic-ext', 'latin'],
  variable: '--font-onest',
  display: 'swap',
});

// Дефолти для всього сайту: пошукові системи й прев'ю посилань. Вони описують головну сторінку, яка
// їх успадковує (картинка прев'ю: app/opengraph-image.png і app/twitter-image.png).
// Інші сторінки, якими діляться (privacy, вхід, реєстрація), задають власні title, canonical, url і
// прев'ю через `createPageMetadata` (lib/seo.ts) з файлом `opengraph-image` поруч зі сторінкою;
// приватні зони (кабінет, адмінка) виключаються через `robots: { index: false }`.
// Спільного `canonical` на весь сайт навмисно немає: його успадкувала б кожна сторінка і видавала б
// себе за головну.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: t.meta.title, template: `%s | ${SITE_NAME}` },
  description: t.meta.description,
  keywords: [...t.meta.keywords],
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: 'education',
  openGraph: {
    type: 'website',
    locale: 'uk_UA',
    siteName: SITE_NAME,
    url: '/',
    title: t.meta.title,
    description: t.meta.description,
  },
  twitter: {
    card: 'summary_large_image',
    title: t.meta.title,
    description: t.meta.description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
  formatDetection: { telephone: false, email: false, address: false },
  verification: env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#D9E9F5',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uk" suppressHydrationWarning className={`${dmSans.variable} ${onest.variable}`}>
      {/* Розширення браузера (наприклад, WOT) додають атрибути до <body> до гідрації React. */}
      <body suppressHydrationWarning>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
