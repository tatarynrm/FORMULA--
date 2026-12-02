import type { SiteContent } from '@formula/shared';

import { CountUp } from '@/components/common/count-up';
import { ImageSlot } from '@/components/common/image-slot';
import { Reveal } from '@/components/common/reveal';
import { SplitText } from '@/components/fx/split-text';
import { SECTION_IDS } from '@/features/site/constants';
import { parseStat } from '@/lib/format';
import { t } from '@/locales';

export function AboutAuthor({ content }: { content: SiteContent['aboutAuthor'] }) {
  const { title, paragraphs, stats, photoFileId } = content;

  return (
    <section id={SECTION_IDS.about} data-site-section="aboutAuthor" className="scroll-mt-28">
      <Reveal
        group
        // `grid-cols-1` це minmax(0, 1fr): неявна колонка `auto` розрослась би до ширини
        // рядка зі статистикою й розтягнула б усю сторінку ширше за екран телефона.
        className="mx-auto grid w-full max-w-318 grid-cols-1 items-center gap-8 px-4 md:grid-cols-2 md:gap-16 md:px-6"
      >
        <ImageSlot
          label={t.landing.aboutAuthor.imageAlt}
          src={photoFileId}
          className="aspect-square md:aspect-10/9"
        />
        <div className="flex min-w-0 flex-col gap-6">
          <SplitText as="h2" onView text={title} className="text-h2 text-foreground" />
          <div className="text-body-md text-text-secondary flex flex-col whitespace-pre-line">
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
          <ul className="grid grid-cols-3 gap-4 pt-6">
            {stats.map((item, index) => {
              const { to, suffix } = parseStat(item.value);
              return (
                <li key={index} className="flex min-w-0 flex-col gap-2">
                  <p className="text-h2 text-primary">
                    <CountUp to={to} suffix={suffix} delay={index * 150} />
                  </p>
                  <p className="text-body-sm text-text-secondary">{item.label}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </Reveal>
    </section>
  );
}
