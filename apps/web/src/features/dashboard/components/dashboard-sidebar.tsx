import { Logo } from '@/components/common/logo';
import { NotificationBell } from '@/features/notifications/components/notification-bell';

import { DashboardNav } from './dashboard-nav';
import { UserCard } from './user-card';

interface DashboardSidebarProps {
  homeHref: string;
  onNavigate?: () => void;
  /** У мобільної панелі є свій дзвіночок, тому копія всередині висувного меню обходиться без нього. */
  withBell?: boolean;
}

export function DashboardSidebar({ homeHref, onNavigate, withBell = true }: DashboardSidebarProps) {
  return (
    // Логотип і картка користувача стоять на місці, а прокручується лише меню між ними.
    <div className="flex h-full min-h-0 flex-col gap-6">
      <div className="flex shrink-0 items-center justify-between gap-3">
        <Logo href={homeHref} size="xl" animated />
        {withBell ? <NotificationBell /> : null}
      </div>
      <div className="scrollbar-brand -mr-2 min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2">
        <DashboardNav onNavigate={onNavigate} />
      </div>
      <div className="shrink-0">
        <UserCard />
      </div>
    </div>
  );
}
