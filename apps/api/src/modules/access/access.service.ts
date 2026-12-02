import { Injectable } from '@nestjs/common';

import { type AdminContext, AccessRepository } from './access.repository.js';

@Injectable()
export class AccessService {
  constructor(private readonly repository: AccessRepository) {}

  getContext(userId: string): Promise<AdminContext | null> {
    return this.repository.findContext(userId);
  }

  isSuperadmin(context: AdminContext | null): boolean {
    return context?.role === 'admin' && context.adminLevel === 'superadmin';
  }

  /** Superadmin можуть користуватися кожним розділом, subadmin лише тими, що їм видано. */
  canUseSection(context: AdminContext | null, sectionKey: string): boolean {
    if (!context || context.role !== 'admin') return false;
    return context.adminLevel === 'superadmin' || context.permissions.includes(sectionKey);
  }

  /** Id кожного адміна, що може користуватися розділом (щоб сповістити всю команду "reviews" чи "support"). */
  listUserIdsWithSection(sectionKey: string): Promise<string[]> {
    return this.repository.listUserIdsWithSection(sectionKey);
  }
}
