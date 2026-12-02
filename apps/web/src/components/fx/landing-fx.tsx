'use client';

import { useEffect, useRef } from 'react';

/**
 * Ефекти, які лежать над усією сторінкою: смужка прогресу прокрутки, плями кольору у фоні, зерно
 * й світла пляма за курсором. Нічого з цього не приймає кліків і не містить тексту.
 */
export function LandingFx() {
  const progressRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const progress = progressRef.current;
    let frame = 0;

    const updateProgress = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress?.style.setProperty('--p', String(max > 0 ? Math.min(1, window.scrollY / max) : 0));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(updateProgress);
    };
    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    // Світла пляма лише для миші й коли рух дозволений.
    const glow = glowRef.current;
    const canGlow = window.matchMedia(
      '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
    ).matches;
    let glowFrame = 0;
    let targetX = 0;
    let targetY = 0;
    let x = 0;
    let y = 0;

    const tick = () => {
      x += (targetX - x) * 0.09;
      y += (targetY - y) * 0.09;
      if (glow) glow.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      glowFrame =
        Math.abs(targetX - x) + Math.abs(targetY - y) < 0.5 ? 0 : requestAnimationFrame(tick);
    };
    const onMove = (event: PointerEvent) => {
      if (!glow) return;
      if (!glowFrame && glow.style.opacity !== '1') {
        // Перший рух: пляма з'являється одразу під курсором, а не летить з кута.
        x = targetX = event.clientX;
        y = targetY = event.clientY;
        glow.style.opacity = '1';
      }
      targetX = event.clientX;
      targetY = event.clientY;
      if (!glowFrame) glowFrame = requestAnimationFrame(tick);
    };
    const onLeave = () => {
      if (glow) glow.style.opacity = '0';
    };
    if (canGlow) {
      window.addEventListener('pointermove', onMove, { passive: true });
      document.documentElement.addEventListener('pointerleave', onLeave);
    }

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      if (frame) cancelAnimationFrame(frame);
      if (glowFrame) cancelAnimationFrame(glowFrame);
    };
  }, []);

  return (
    <>
      <div className="fx-ambient" aria-hidden>
        <i />
        <i />
        <i />
      </div>
      <div ref={glowRef} className="fx-cursor" aria-hidden />
      <div className="fx-grain" aria-hidden />
      <div ref={progressRef} className="fx-progress" aria-hidden />
    </>
  );
}
