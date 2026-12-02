/** Чи користувач зараз на сайті і коли його востаннє бачили. */
export interface UserPresence {
  /** Бачили в межах онлайн-вікна (див. `PRESENCE.ONLINE_WINDOW_SECONDS`). */
  online: boolean;
  /** Останній запит користувача (ISO), `null` для акаунта, що ніколи не входив. */
  lastSeenAt: string | null;
}

/** Один відрізок активності: від першого запиту до останнього перед довгою паузою. */
export interface PresenceSession {
  id: string;
  startedAt: string;
  lastSeenAt: string;
  durationSeconds: number;
}

/** Історія активності одного студента, найновіша сесія першою. */
export interface StudentPresenceHistory extends UserPresence {
  sessions: PresenceSession[];
  /** Дні, коли за останні 30 днів була хоча б одна сесія. */
  activeDaysLast30: number;
}
