'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { LinkButton } from '@/components/common/link-button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { authApi } from '@/features/auth/api/auth-api';
import { useCurrentUser } from '@/features/auth/hooks/use-current-user';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

interface SiteAuthActionsProps {
  /** `row` у header (ховається нижче `md`), `column` у мобільному sheet. */
  layout: 'row' | 'column';
  onNavigate?: () => void;
  className?: string;
}

/**
 * Кнопки авторизації публічного header. Гість бачить "увійти / зареєструватися"; користувач, що увійшов,
 * бачить вхід у свій кабінет (або адмінку) і кнопку виходу з підтвердженням, яка лишає його на сторінці.
 */
export function SiteAuthActions({ layout, onNavigate, className }: SiteAuthActionsProps) {
  const { data: user, isPending } = useCurrentUser();
  const queryClient = useQueryClient();
  const router = useRouter();
  const copy = t.site.nav;
  const dialog = t.common.logoutDialog;

  const logout = useMutation({
    mutationFn: authApi.logout,
    onSettled: () => {
      queryClient.clear();
      router.refresh();
      onNavigate?.();
    },
  });

  const row = layout === 'row';
  const buttonClass = row ? 'px-9' : undefined;

  if (isPending) {
    return (
      <div className={cn(row ? 'flex items-center gap-2' : 'flex flex-col gap-2', className)}>
        <Skeleton className={row ? 'h-11 w-28 rounded-full' : 'h-11 w-full rounded-full'} />
        <Skeleton className={row ? 'h-11 w-40 rounded-full' : 'h-11 w-full rounded-full'} />
      </div>
    );
  }

  if (user) {
    const isAdmin = user.role === 'admin';
    return (
      <div className={cn(row ? 'flex items-center gap-2' : 'flex flex-col gap-2', className)}>
        {/* Вихід питає підтвердження, як і в кабінеті: випадковий клік не має розлогінювати. */}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="secondary"
              className={buttonClass}
              disabled={logout.isPending}
            >
              {copy.logout}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{dialog.title}</AlertDialogTitle>
              <AlertDialogDescription>{dialog.description}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{dialog.cancel}</AlertDialogCancel>
              <AlertDialogAction onClick={() => logout.mutate()}>
                {dialog.confirm}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <LinkButton href={isAdmin ? '/admin' : '/cabinet'} onClick={onNavigate}>
          {isAdmin ? copy.adminPanel : copy.cabinet}
        </LinkButton>
      </div>
    );
  }

  return (
    <div className={cn(row ? 'flex items-center gap-2' : 'flex flex-col gap-2', className)}>
      <LinkButton href="/login" variant="secondary" className={buttonClass} onClick={onNavigate}>
        {copy.login}
      </LinkButton>
      <LinkButton href="/register" onClick={onNavigate}>
        {copy.register}
      </LinkButton>
    </div>
  );
}
