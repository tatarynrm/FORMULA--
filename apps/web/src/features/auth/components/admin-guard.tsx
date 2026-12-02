'use client';

import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';

import { EmptyState } from '@/components/common/empty-state';
import { LogoLoader } from '@/components/common/logo-loader';
import { getAdminSections } from '@/features/admin/constants';
import { useMenu } from '@/features/menu/hooks/use-menu';
import { t } from '@/locales';

import { useCurrentUser } from '../hooks/use-current-user';

/**
 * Перевірка на рівні UI для адмінської частини. Справжню перевірку робить guard розділів на кожному
 * маршруті api; ця лише не дає показувати сторінки, на які в людини немає прав. Субадмін, який відкриває
 * `/admin` без першого розділу, потрапляє на перший розділ, який у нього є (або в профіль).
 */
export function AdminGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: user, isPending: userPending } = useCurrentUser();
  const { data: menu, isPending: menuPending } = useMenu();

  const isAdmin = user?.role === 'admin';
  const sections = getAdminSections(pathname);
  // `null`: невідомий нам адмінський маршрут (Next покаже 404). `[]`: його може відкрити будь-який адмін.
  const allowed =
    sections === null ||
    sections.length === 0 ||
    (menu?.some((item) => sections.includes(item.key)) ?? false);
  const fallback = menu?.[0]?.href ?? '/admin/profile';

  useEffect(() => {
    if (isAdmin && menu && !allowed && pathname === '/admin') {
      router.replace(fallback);
    }
  }, [isAdmin, menu, allowed, pathname, fallback, router]);

  if (userPending || menuPending) return <LogoLoader size="lg" fill />;
  if (!isAdmin) return <EmptyState title={t.admin.forbidden} />;
  if (!allowed) {
    // На корені редірект уже робить ефект вище.
    return pathname === '/admin' ? (
      <LogoLoader size="lg" fill />
    ) : (
      <EmptyState title={t.admin.forbidden} />
    );
  }
  return children;
}
