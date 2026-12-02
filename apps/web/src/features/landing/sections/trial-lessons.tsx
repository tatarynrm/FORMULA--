import type { SiteContent } from '@formula/shared';
import Image from 'next/image';

import { Container } from '@/components/common/container';
import { LinkButton } from '@/components/common/link-button';
import { Reveal } from '@/components/common/reveal';
import { FxCard } from '@/components/fx/fx-card';
import { ScrollCarousel } from '@/components/common/scroll-carousel';
import { SECTION_IDS } from '@/features/site/constants';
import { siteMediaUrl } from '@/lib/files';
import { t } from '@/locales';

const PLAY_CLASS =
  'bg-primary hover:bg-primary-hover fx-pulse flex items-center justify-center rounded-full p-5 transition-colors';

/** Відкриває відео уроку; без посилання це лише частина картинки. */
function PlayButton({ videoUrl, title }: { videoUrl: string; title: string }) {
  const label = `${t.landing.trialLessons.play}: ${title}`;
  const icon = <Image src="/landing/icon-play.svg" alt="" width={24} height={24} unoptimized />;

  return videoUrl ? (
    <a
      href={videoUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className={PLAY_CLASS}
    >
      {icon}
    </a>
  ) : (
    <button type="button" aria-label={label} className={PLAY_CLASS}>
      {icon}
    </button>
  );
}

export function TrialLessons({ content }: { content: SiteContent['trialLessons'] }) {
  const { title, cta, items } = content;

  return (
    <section id={SECTION_IDS.trial} data-site-section="trialLessons" className="scroll-mt-28">
      <Container className="flex flex-col items-center gap-10">
        <Reveal className="w-full">
          <ScrollCarousel
            title={title}
            className="w-full"
            columnsClassName="auto-cols-[85%] sm:auto-cols-[calc(50%-0.75rem)] lg:auto-cols-[calc((100%-3rem)/3)]"
          >
            {items.map((item, index) => (
              <article key={index} className="flex snap-start flex-col gap-4">
                <FxCard
                  as="div"
                  tilt={3}
                  className="fx-slot relative flex h-62.5 items-center justify-center rounded-2xl"
                >
                  {item.videoFileId ? (
                    <video
                      src={siteMediaUrl(item.videoFileId)}
                      controls
                      preload="metadata"
                      aria-label={item.title}
                      className="absolute inset-0 size-full rounded-[inherit] object-cover"
                    />
                  ) : (
                    <PlayButton videoUrl={item.videoUrl} title={item.title} />
                  )}
                  <span className="bg-primary text-primary-foreground text-body-sm absolute right-4 bottom-4 rounded-3xl px-4 py-1.5 font-medium">
                    {item.duration}
                  </span>
                </FxCard>
                <div className="flex flex-col gap-2">
                  <h3 className="text-h3 text-foreground">{item.title}</h3>
                  <p className="text-body-md text-text-secondary whitespace-pre-line">
                    {item.description}
                  </p>
                </div>
              </article>
            ))}
          </ScrollCarousel>
        </Reveal>
        <Reveal delay={150}>
          <LinkButton href="/register">{cta}</LinkButton>
        </Reveal>
      </Container>
    </section>
  );
}
