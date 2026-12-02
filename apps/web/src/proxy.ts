import { AUTH_COOKIES } from '@formula/shared';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PROTECTED_PREFIXES = ['/cabinet', '/admin', '/onboarding'];
const GUEST_ONLY_PATHS = ['/login', '/register'];

function matchesSection(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Читає claim ролі з access token БЕЗ перевірки підпису.
 * Це лише підказка, щоб завчасно відправити студентів геть; кожен адмінський api-маршрут усе одно
 * перевіряє token і роль, тож підроблений cookie нічого не дасть.
 */
function readRoleHint(request: NextRequest): string | null {
  const token = request.cookies.get(AUTH_COOKIES.ACCESS)?.value;
  const payload = token?.split('.')[1];
  if (!payload) return null;

  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const role: unknown = (JSON.parse(json) as { role?: unknown }).role;
    return typeof role === 'string' ? role : null;
  } catch {
    return null;
  }
}

/**
 * Оптимістична перевірка: дивиться лише, чи є refresh cookie, щоб гості без входу не бачили
 * оболонку кабінету, і відсилає студентів із /admin. Справжня авторизація відбувається в api.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = request.cookies.has(AUTH_COOKIES.REFRESH);

  if (!hasSession && PROTECTED_PREFIXES.some((prefix) => matchesSection(pathname, prefix))) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (hasSession && matchesSection(pathname, '/admin')) {
    const role = readRoleHint(request);
    // Немає access cookie (протух) означає невідому роль: після refresh вирішує клієнтський AdminGuard.
    if (role !== null && role !== 'admin') {
      return NextResponse.redirect(new URL('/cabinet', request.url));
    }
  }

  if (hasSession && GUEST_ONLY_PATHS.includes(pathname)) {
    const role = readRoleHint(request);
    return NextResponse.redirect(new URL(role === 'admin' ? '/admin' : '/cabinet', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/cabinet/:path*', '/admin/:path*', '/onboarding', '/login', '/register'],
};
