'use client';

import type { CreateMenuItemInput, MenuAudience, UpdateMenuItemInput } from '@formula/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { menuApi } from '../api/menu-api';

export const MENU_KEY = ['menu'] as const;
const editorKey = (audience: MenuAudience) => ['admin', 'menu', audience] as const;

/** Навігація користувача, що увійшов, яку віддає api. */
export function useMenu() {
  return useQuery({
    queryKey: MENU_KEY,
    queryFn: menuApi.mine,
    staleTime: 60_000,
  });
}

/** Текст пункту меню типу сторінка, для тих, хто його відкриває. */
export function useMenuPage(itemId: string) {
  return useQuery({
    queryKey: ['menu', 'page', itemId],
    queryFn: () => menuApi.page(itemId),
    retry: false,
  });
}

/** Текст сторінки для редактора суперадміна та його збереження. */
export function useMenuPageEditor(itemId: string) {
  const queryClient = useQueryClient();

  const body = useQuery({
    queryKey: ['admin', 'menu', 'page', itemId],
    queryFn: () => menuApi.pageBody(itemId),
    // Редактор тримає власну чернетку, тож фонове перезавантаження лише затерло б набране.
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  });
  const save = useMutation({
    mutationFn: (bodyHtml: string) => menuApi.savePageBody(itemId, bodyHtml),
    onSuccess: (saved) => {
      queryClient.setQueryData(['admin', 'menu', 'page', itemId], saved);
      void queryClient.invalidateQueries({ queryKey: ['menu', 'page', itemId] });
    },
  });
  return { body, save };
}

export function useMenuEditor(audience: MenuAudience) {
  return useQuery({ queryKey: editorKey(audience), queryFn: () => menuApi.list(audience) });
}

/** Мутації для редактора суперадміна. Живе бічне меню оновлюється після кожної зміни. */
export function useMenuMutations(audience: MenuAudience) {
  const queryClient = useQueryClient();
  const onSuccess = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: editorKey(audience) }),
      queryClient.invalidateQueries({ queryKey: MENU_KEY }),
    ]);
  };

  return {
    create: useMutation({
      mutationFn: (input: CreateMenuItemInput) => menuApi.create(input),
      onSuccess,
    }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: UpdateMenuItemInput }) =>
        menuApi.update(id, input),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: (id: string) => menuApi.remove(id), onSuccess }),
    reorder: useMutation({
      mutationFn: (ids: string[]) => menuApi.reorder(audience, ids),
      onSuccess,
    }),
  };
}
