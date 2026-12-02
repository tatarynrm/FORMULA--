'use client';

import { useEffect } from 'react';

import { ErrorIllustration } from '@/components/common/status-illustrations';
import { StatusScene } from '@/components/common/status-scene';
import { Button } from '@/components/ui/button';
import { t } from '@/locales';

import './globals.css';

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/** Остання інстанція: замінює кореневий layout, коли той падає, тому має власні <html> і стилі. */
export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    // TODO: передавати помилки в сервіс відстеження, коли його оберемо.
    console.error(error);
  }, [error]);

  return (
    <html lang="uk">
      <body>
        <StatusScene
          showLogo={false}
          eyebrow={t.errors.genericEyebrow}
          title={t.errors.genericTitle}
          description={t.errors.genericDescription}
          illustration={<ErrorIllustration />}
          actions={
            <>
              <Button onClick={reset}>{t.errors.retry}</Button>
              {/* Повне завантаження сторінки навмисно: зламатися міг саме router. */}
              <Button
                variant="secondary"
                // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                onClick={() => (window.location.href = '/')}
              >
                {t.errors.home}
              </Button>
            </>
          }
        />
      </body>
    </html>
  );
}
