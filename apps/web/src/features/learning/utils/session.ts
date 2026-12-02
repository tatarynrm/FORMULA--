import { authApi } from '@/features/auth/api/auth-api';

/**
 * Файли (картинки, відео, завантаження) браузер тягне сам, із session cookie, який міг
 * протухнути, поки сторінка лишалась відкритою. Запит поточного користувача в api оновлює cookie,
 * якщо треба, і наступний запит файлу знову працює.
 */
export async function ensureFreshSession(): Promise<void> {
  try {
    await authApi.me();
  } catch {
    // Тут нічого робити: наступний запит файлу сам повідомить про свою помилку.
  }
}
