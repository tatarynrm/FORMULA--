import type { MessengerBot } from '@formula/shared';
import { Injectable } from '@nestjs/common';

import type { MessengerProvider } from './messenger.types.js';

/** Місце, де сходяться провайдери месенджерів: кожен реєструється сам, решта шукає їх за назвою. */
@Injectable()
export class MessengerRegistry {
  private readonly providers = new Map<MessengerBot, MessengerProvider>();

  register(provider: MessengerProvider): void {
    this.providers.set(provider.name, provider);
  }

  get(name: string): MessengerProvider | undefined {
    return this.providers.get(name as MessengerBot);
  }

  all(): MessengerProvider[] {
    return [...this.providers.values()];
  }
}
