'use client';

import { useEffect } from 'react';

import { EDITOR_MESSAGE_SOURCE } from '../editor-protocol';

const STYLE = `
  [role="dialog"][aria-modal="false"] { display: none !important; }
  .se-box { position: fixed; z-index: 2147483000; pointer-events: none; border-radius: 16px; opacity: 0; transition: opacity .18s; }
  .se-box[data-on] { opacity: 1; }
  .se-hover { border: 2px dashed #e4739f; }
  .se-active { border: 2px solid #e4739f; box-shadow: 0 0 0 100vmax rgba(37, 40, 58, .17); }
  .se-label { position: absolute; left: -2px; top: -32px; padding: 7px 11px; border-radius: 9px 9px 9px 0; background: #e4739f; color: #fff; font: 600 12px/1 system-ui, sans-serif; white-space: nowrap; }
  .se-box[data-inside] .se-label { top: 8px; left: 8px; border-radius: 9px; }
  .se-hover .se-label { background: #fff; color: #25283a; box-shadow: 0 2px 10px rgba(0,0,0,.18); }
`;

function post(message: Record<string, unknown>) {
  window.parent.postMessage({ source: EDITOR_MESSAGE_SOURCE, ...message }, window.location.origin);
}

function makeBox(className: string): HTMLDivElement {
  const box = document.createElement('div');
  box.className = `se-box ${className}`;
  const label = document.createElement('span');
  label.className = 'se-label';
  box.append(label);
  document.body.append(box);
  return box;
}

/**
 * Працює лише тоді, коли сайт відкрито всередині редактора («Керування сайтом», `?editor=1`).
 * Показує рамку навколо блоку, який редагують, підсвічує блок під курсором і повідомляє
 * редактор, по якому блоку клікнули. Для звичайних відвідувачів нічого не робить.
 */
export function SitePreviewBridge() {
  useEffect(() => {
    const inEditor =
      window.parent !== window && new URLSearchParams(window.location.search).get('editor') === '1';
    if (!inEditor) return;

    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.append(style);
    const hoverBox = makeBox('se-hover');
    const activeBox = makeBox('se-active');

    let labels: Record<string, string> = {};
    let active: string | null = null;
    let hover: string | null = null;
    let frame = 0;

    const find = (key: string | null) =>
      key ? document.querySelector<HTMLElement>(`[data-site-section="${key}"]`) : null;

    function place(box: HTMLDivElement, key: string | null) {
      const element = find(key);
      if (!element || !key) {
        box.removeAttribute('data-on');
        return;
      }
      const rect = element.getBoundingClientRect();
      box.style.left = `${rect.left}px`;
      box.style.top = `${rect.top}px`;
      box.style.width = `${rect.width}px`;
      box.style.height = `${rect.height}px`;
      const label = box.firstElementChild;
      if (label) label.textContent = labels[key] ?? key;
      // Якщо над блоком немає місця для підпису, він лягає всередину.
      if (rect.top < 40) box.setAttribute('data-inside', '');
      else box.removeAttribute('data-inside');
      box.setAttribute('data-on', '');
    }

    // Блок рухається разом із прокруткою, тож рамку оновлюємо кожен кадр.
    const loop = () => {
      place(activeBox, active);
      place(hoverBox, hover && hover !== active ? hover : null);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent || event.origin !== window.location.origin) return;
      const data = event.data as { source?: string; type?: string } & Record<string, unknown>;
      if (data?.source !== EDITOR_MESSAGE_SOURCE) return;

      if (data.type === 'init') {
        labels = (data.labels as Record<string, string>) ?? {};
      } else if (data.type === 'focus') {
        active = typeof data.section === 'string' ? data.section : null;
        const element = find(active);
        if (element && data.scroll) {
          const top = active === 'header' ? 0 : element.getBoundingClientRect().top + scrollY - 120;
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        }
      }
    };

    const sectionOf = (target: EventTarget | null) =>
      (target as Element | null)?.closest<HTMLElement>('[data-site-section]')?.dataset
        .siteSection ?? null;

    // Фаза capture на window: раніше за плавну прокрутку й навігацію сайту.
    const onClick = (event: MouseEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      const key = sectionOf(event.target);
      if (key) post({ type: 'select', section: key });
    };
    const onMove = (event: MouseEvent) => {
      hover = sectionOf(event.target);
    };
    const onLeave = () => {
      hover = null;
    };

    window.addEventListener('message', onMessage);
    window.addEventListener('click', onClick, true);
    window.addEventListener('mousemove', onMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);
    post({ type: 'ready' });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('message', onMessage);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('mousemove', onMove);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      hoverBox.remove();
      activeBox.remove();
      style.remove();
    };
  }, []);

  return null;
}
