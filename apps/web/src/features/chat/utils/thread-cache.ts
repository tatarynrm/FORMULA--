import type {
  ChatConversation,
  ChatMessage,
  ChatMessagesPage,
  ChatSenderRole,
  ChatThread,
} from '@formula/shared';

import type { SendState, StatusNotice, ThreadData, ThreadMessage } from '../types';

/** Чисті оновлення закешованого треду. Кожна функція повертає новий об'єкт і нічого не мутує. */

const time = (iso: string) => new Date(iso).getTime();

/** Спершу найстаріші; при однаковому часі порядок зберігається (оптимістичні рядки лишаються після того, що було перед ними). */
function sortMessages(messages: ThreadMessage[]): ThreadMessage[] {
  return [...messages].sort((left, right) => time(left.createdAt) - time(right.createdAt));
}

/** Закрита розмова починається з рядка "закрито" на момент останньої зміни. */
function initialNotices(conversation: ChatConversation): StatusNotice[] {
  return conversation.status === 'closed'
    ? [{ id: `closed-${conversation.updatedAt}`, status: 'closed', at: conversation.updatedAt }]
    : [];
}

/**
 * Перетворює відповідь api на дані треду. Повторний запит (після перепідключення або при монтуванні)
 * зберігає старіші сторінки й оптимістичні рядки, що вже були на екрані: свіжі повідомлення
 * зливаються за id, і виграє серверна копія (в ній найновіший `readAt`).
 */
export function mergeThread(fresh: ChatThread, previous: ThreadData | undefined): ThreadData {
  if (!previous || previous.conversation.id !== fresh.conversation.id) {
    return { ...fresh, notices: initialNotices(fresh.conversation) };
  }

  const byId = new Map<string, ThreadMessage>();
  for (const message of previous.messages) byId.set(message.id, message);
  for (const message of fresh.messages) byId.set(message.id, message);

  const freshOldest = fresh.messages[0];
  const previousOldest = previous.messages.find((message) => !message.localId);
  // Старіші сторінки завантажили раніше, вони сягають далі за свіжу сторінку, тому їхній `hasMore` правдивий.
  const hasMore =
    freshOldest && previousOldest && time(previousOldest.createdAt) < time(freshOldest.createdAt)
      ? previous.hasMore
      : fresh.hasMore;

  return setConversation(
    { ...previous, messages: sortMessages([...byId.values()]), hasMore },
    fresh.conversation,
  );
}

/** Прийшли старіші повідомлення: вони йдуть перед усім, що на екрані. */
export function prependMessages(data: ThreadData, page: ChatMessagesPage): ThreadData {
  const known = new Set(data.messages.map((message) => message.id));
  const older = page.messages.filter((message) => !known.has(message.id));
  return { ...data, messages: [...older, ...data.messages], hasMore: page.hasMore };
}

/** Оптимістичний рядок, який замінює серверне повідомлення від нас, якщо такий є. */
function findPendingTwin(
  messages: ThreadMessage[],
  message: ChatMessage,
  side: ChatSenderRole,
): ThreadMessage | undefined {
  if (message.senderRole !== side) return undefined;
  return messages.find(
    (candidate) =>
      candidate.localId !== undefined &&
      candidate.state === 'sending' &&
      candidate.body === message.body &&
      candidate.imageFileId === message.imageFileId,
  );
}

/**
 * Повідомлення прийшло через live-стрім (або повернулось із `send`). Дублікати відкидаються,
 * а оптимістичний рядок від нас замінюється його серверною копією.
 */
export function appendMessage(
  data: ThreadData,
  message: ChatMessage,
  side: ChatSenderRole,
  localId?: string,
): ThreadData {
  if (data.messages.some((candidate) => candidate.id === message.id)) {
    // Уже на екрані (стрім випередив `send`): прибираємо лише оптимістичного двійника.
    return localId
      ? { ...data, messages: data.messages.filter((candidate) => candidate.localId !== localId) }
      : data;
  }

  const twin = localId
    ? data.messages.find((candidate) => candidate.localId === localId)
    : findPendingTwin(data.messages, message, side);
  const messages = twin
    ? data.messages.map((candidate) => (candidate === twin ? message : candidate))
    : [...data.messages, message];

  return { ...data, messages: sortMessages(messages) };
}

export function addLocalMessage(data: ThreadData, message: ThreadMessage): ThreadData {
  return { ...data, messages: [...data.messages, message] };
}

export function setLocalState(data: ThreadData, localId: string, state: SendState): ThreadData {
  return {
    ...data,
    messages: data.messages.map((message) =>
      message.localId === localId ? { ...message, state } : message,
    ),
  };
}

export function removeLocalMessage(data: ThreadData, localId: string): ThreadData {
  return { ...data, messages: data.messages.filter((message) => message.localId !== localId) };
}

/** Повідомлення вказаної ролі, які ще не прочитані. */
export function unreadCount(data: ThreadData, role: ChatSenderRole): number {
  return data.messages.filter(
    (message) => message.senderRole === role && message.readAt === null && !message.localId,
  ).length;
}

/** Позначає кожне непрочитане повідомлення ролі `role` прочитаним о `readAt`. */
export function markRead(data: ThreadData, role: ChatSenderRole, readAt: string): ThreadData {
  if (unreadCount(data, role) === 0) return data;
  return {
    ...data,
    messages: data.messages.map((message) =>
      message.senderRole === role && message.readAt === null && !message.localId
        ? { ...message, readAt }
        : message,
    ),
  };
}

/**
 * Розмова змінилась (перемикання статусу або копія, що приходить із надісланим повідомленням).
 * Зміна статусу додає системний рядок на час цієї зміни.
 */
export function setConversation(data: ThreadData, conversation: ChatConversation): ThreadData {
  const changed = data.conversation.status !== conversation.status;
  const notices = changed
    ? [
        ...data.notices,
        {
          id: `${conversation.status}-${Date.now()}`,
          status: conversation.status,
          at: new Date().toISOString(),
        },
      ]
    : data.notices;
  return { ...data, conversation, notices };
}
