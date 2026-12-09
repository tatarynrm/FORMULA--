/** Невелика частина Telegram Bot API, яку використовує бот (https://core.telegram.org/bots/api). */

export interface TelegramUser {
  id: number;
  is_bot: boolean;
  first_name: string;
  username?: string;
}

export interface TelegramChat {
  id: number;
  type: 'private' | 'group' | 'supergroup' | 'channel';
}

/** Контакт, який надіслала людина; з кнопкою "поділитися номером" він власний (`user_id` збігається). */
export interface TelegramContact {
  phone_number: string;
  first_name: string;
  user_id?: number;
}

export interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: TelegramChat;
  text?: string;
  contact?: TelegramContact;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

export interface TelegramCallbackQuery {
  id: string;
  from: TelegramUser;
  message?: TelegramMessage;
  data?: string;
}

/** Клавіатура з однією кнопкою, що просить Telegram надіслати власний номер телефону людини. */
export interface TelegramRequestContactKeyboard {
  keyboard: { text: string; request_contact: true }[][];
  resize_keyboard: true;
  one_time_keyboard: true;
}

export interface TelegramRemoveKeyboard {
  remove_keyboard: true;
}

export interface TelegramInlineButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export interface TelegramInlineKeyboard {
  inline_keyboard: TelegramInlineButton[][];
}

export type TelegramReplyMarkup =
  TelegramRequestContactKeyboard | TelegramRemoveKeyboard | TelegramInlineKeyboard;

export interface TelegramBotCommand {
  command: string;
  description: string;
}

export interface TelegramMe {
  id: number;
  username?: string;
}
