import { apiFetch } from '@/lib/api-client';

export interface MailMessageSummary {
  uid: number;
  from: string;
  fromName: string;
  subject: string;
  date: string;
  unread: boolean;
}

export interface MailMessage extends Omit<MailMessageSummary, 'fromName' | 'unread'> {
  to: string;
  text: string;
}

export const mailboxApi = {
  status: () => apiFetch<{ configured: boolean; address: string | null }>('/admin/mail/status'),
  inbox: () => apiFetch<MailMessageSummary[]>('/admin/mail/messages'),
  sent: () => apiFetch<MailMessageSummary[]>('/admin/mail/sent'),
  read: (uid: number) => apiFetch<MailMessage | null>(`/admin/mail/messages/${uid}`),
  readSent: (uid: number) => apiFetch<MailMessage | null>(`/admin/mail/sent/${uid}`),
  reply: (uid: number, text: string) =>
    apiFetch<{ sent: true }>(`/admin/mail/messages/${uid}/reply`, {
      method: 'POST',
      body: { text },
    }),
};
