import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { Container } from '@/components/common/container';
import { SiteHeader } from '@/features/site/components/site-header';

// Сторінки входу й реєстрації нічого не варті в пошуковій видачі (і закриті в robots.txt).
export const metadata: Metadata = { robots: { index: false, follow: true } };

// Меню в шапці редагується, див. app/(public)/page.tsx.
export const revalidate = 30;

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="pt-10 pb-20">
        <Container className="flex justify-center">{children}</Container>
      </main>
    </>
  );
}
