import { z } from 'zod';

const envSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default('http://localhost:3000'),
  NEXT_PUBLIC_API_URL: z.url().default('http://localhost:4000/api'),
  // Token із Google Search Console (метод HTML-тегу). Необов'язковий.
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: z.string().optional(),
});

// Next.js вбудовує NEXT_PUBLIC_* лише при прямому зверненні до властивості, тому кожен ключ перелічено явно.
export const env = envSchema.parse({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION:
    process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
});
