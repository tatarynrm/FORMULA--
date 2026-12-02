'use client';

import { createContext, useContext } from 'react';

export interface MessageListActions {
  /** Картинка завантажилась: список тримає на місці те, що на екрані. */
  onImageLoad: (image: HTMLImageElement) => void;
  openImage: (fileId: string) => void;
  retrySend: (localId: string) => void;
  discardSend: (localId: string) => void;
}

const noop = () => {};

/** Що бульбашка десь глибоко в списку може попросити в нього без передавання props через кожен рівень. */
export const MessageListContext = createContext<MessageListActions>({
  onImageLoad: noop,
  openImage: noop,
  retrySend: noop,
  discardSend: noop,
});

export const useMessageListActions = () => useContext(MessageListContext);
