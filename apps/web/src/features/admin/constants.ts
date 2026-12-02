/**
 * Які розділи адмінки (ключі меню) можуть відкривати адмінський маршрут. Api перевіряє доступ до
 * розділу на кожному запиті; ця мапа дає змогу UI показати стан "немає доступу" або зробити
 * редірект ще до запиту. Порожній список означає "будь-який адмін" (наприклад профіль).
 */
const ROUTE_SECTIONS: ReadonlyArray<{ prefix: string; sections: readonly string[] }> = [
  { prefix: '/admin/subjects', sections: ['subjects'] },
  { prefix: '/admin/subtopics', sections: ['subjects'] },
  // Тест належить до розділу своєї колекції (тести підтем: предмети, потім бази, буклети,
  // AMPS), а це відомо лише після завантаження, тому редактор відкриває будь-який із них. Рішення за api.
  { prefix: '/admin/tests', sections: ['subjects', 'bases', 'booklets', 'amps'] },
  { prefix: '/admin/bases', sections: ['bases'] },
  { prefix: '/admin/booklets', sections: ['booklets'] },
  { prefix: '/admin/amps', sections: ['amps'] },
  { prefix: '/admin/reviews', sections: ['reviews'] },
  { prefix: '/admin/students', sections: ['students'] },
  { prefix: '/admin/support', sections: ['support'] },
  { prefix: '/admin/news', sections: ['news'] },
  { prefix: '/admin/testimonials', sections: ['testimonials'] },
  { prefix: '/admin/site', sections: ['site'] },
  { prefix: '/admin/mail', sections: ['mail'] },
  { prefix: '/admin/catalogs', sections: ['catalogs'] },
  // Власна стрічка сповіщень адміна (дзвіночок): будь-який адмін.
  { prefix: '/admin/inbox', sections: [] },
  { prefix: '/admin/staff', sections: ['staff'] },
  { prefix: '/admin/menu', sections: ['menu'] },
  { prefix: '/admin/profile', sections: [] },
  // Сторінки, які суперадмін додав у меню адмінки: api відкриває сторінку лише адмінам, які бачать її пункт.
  { prefix: '/admin/pages', sections: [] },
];

/**
 * Розділи, що можуть відкривати `pathname`: `[]` для будь-якого адміна, `null` для невідомого
 * маршруту. Корінь адмінки це список предметів.
 */
export function getAdminSections(pathname: string): readonly string[] | null {
  if (pathname === '/admin') return ['subjects'];
  const match = ROUTE_SECTIONS.find(
    ({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  return match?.sections ?? null;
}
