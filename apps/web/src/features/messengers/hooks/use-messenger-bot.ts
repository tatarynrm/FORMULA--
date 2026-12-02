'use client';

import type { MessengerBot, MessengerBotStatus } from '@formula/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useRealtimeEvent } from '@/features/realtime/hooks/use-realtime-event';

import { messengersApi } from '../api/messengers-api';

export const messengerKeys = {
  bot: (provider: MessengerBot) => ['messengers', provider] as const,
};

/** Запасний варіант, поки живий потік не працює: як часто опитувати, поки триває підключення. */
const WAITING_POLL_MS = 4000;

/**
 * Як бот месенджера підключений до цього акаунта. api надсилає `messenger.updated`, коли
 * людина завершує в месенджері (або щось змінює в іншій вкладці), тож картка слідує за цим
 * без перезавантаження; `waiting` додає повільне опитування на ті хвилини між "відкрити бота" і "готово".
 */
export function useMessengerBot(provider: MessengerBot, waiting = false) {
  const queryClient = useQueryClient();
  useRealtimeEvent('messenger.updated', (event) => {
    if (event.provider === provider) {
      void queryClient.invalidateQueries({ queryKey: messengerKeys.bot(provider) });
    }
  });

  return useQuery({
    queryKey: messengerKeys.bot(provider),
    queryFn: () => messengersApi.status(provider),
    staleTime: 30_000,
    refetchInterval: waiting ? WAITING_POLL_MS : false,
  });
}

function useSetStatus(provider: MessengerBot) {
  const queryClient = useQueryClient();
  return (status: MessengerBotStatus) =>
    queryClient.setQueryData(messengerKeys.bot(provider), status);
}

export function useCreateBotLink(provider: MessengerBot) {
  return useMutation({ mutationFn: () => messengersApi.createLink(provider) });
}

export function useUnlinkBot(provider: MessengerBot) {
  const setStatus = useSetStatus(provider);
  return useMutation({
    mutationFn: () => messengersApi.unlink(provider),
    onSuccess: setStatus,
  });
}

export function useBotNotifications(provider: MessengerBot) {
  const setStatus = useSetStatus(provider);
  return useMutation({
    mutationFn: (enabled: boolean) => messengersApi.setNotifications(provider, enabled),
    onSuccess: setStatus,
  });
}
