import { z } from 'zod';

import { MENU, MENU_AUDIENCES, MENU_ICONS, MENU_ITEM_KINDS } from '../constants/index.js';

/** Один пункт навігації в тому вигляді, як його рендерить web-застосунок. */
export const menuItemSchema = z.object({
  id: z.uuid(),
  key: z.string(),
  label: z.string(),
  href: z.string(),
  icon: z.enum(MENU_ICONS),
  exact: z.boolean(),
  kind: z.enum(MENU_ITEM_KINDS),
});

/** Повний рядок для редактора меню superadmin. */
export const menuItemAdminSchema = menuItemSchema.extend({
  audience: z.enum(MENU_AUDIENCES),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  isSystem: z.boolean(),
  superadminOnly: z.boolean(),
});

const labelSchema = z.string().trim().min(1).max(MENU.LABEL_MAX_LENGTH);
/** Лише шляхи всередині сайту, щоб пункт меню ніколи не вів на інший домен. */
const hrefSchema = z
  .string()
  .trim()
  .max(MENU.HREF_MAX_LENGTH)
  .regex(/^\/(?!\/)[\w\-./]*$/, 'Must be a path inside the site');

/** Для link потрібен шлях; page отримує власну адресу від api. */
export const createMenuItemSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('link'),
    audience: z.enum(MENU_AUDIENCES),
    label: labelSchema,
    href: hrefSchema,
    icon: z.enum(MENU_ICONS),
  }),
  z.object({
    kind: z.literal('page'),
    audience: z.enum(MENU_AUDIENCES),
    label: labelSchema,
    icon: z.enum(MENU_ICONS),
  }),
]);

export const updateMenuItemSchema = z.object({
  label: labelSchema.optional(),
  href: hrefSchema.optional(),
  icon: z.enum(MENU_ICONS).optional(),
  isActive: z.boolean().optional(),
});

/** Вміст пункту меню типу page, у тому вигляді, як його бачать ті, хто може його відкрити. */
export const menuPageSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  bodyHtml: z.string(),
});

export const updateMenuPageSchema = z.object({ bodyHtml: z.string().max(MENU.PAGE_MAX_LENGTH) });

export type MenuPage = z.infer<typeof menuPageSchema>;
export type UpdateMenuPageInput = z.infer<typeof updateMenuPageSchema>;
export type MenuItem = z.infer<typeof menuItemSchema>;
export type MenuItemAdmin = z.infer<typeof menuItemAdminSchema>;
export type CreateMenuItemInput = z.infer<typeof createMenuItemSchema>;
export type UpdateMenuItemInput = z.infer<typeof updateMenuItemSchema>;
