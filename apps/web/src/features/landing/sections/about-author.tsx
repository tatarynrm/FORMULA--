import type { SiteContent } from '@formula/shared';

import { CountUp } from '@/components/common/count-up';
import { ImageSlot } from '@/components/common/image-slot';
import { Reveal } from '@/components/common/reveal';
import { SECTION_IDS } from '@/features/site/constants';
import { parseStat } from '@/lib/format';
import { t } from '@/locales';

interface AboutAuthorProps {
  content: SiteContent['aboutAuthor'];
  /** The same three numbers as under the first screen. */
  numbers: SiteContent['keyNumbers'];
}

export function AboutAuthor({ content, numbers }: AboutAuthorProps) {
  const { title, paragraphs } = content;

  return (
    <section id={SECTION_IDS.about} className="scroll-mt-28">
      <Reveal
        group
        // `grid-cols-1` is minmax(0, 1fr): the implicit `auto` column would grow to the width of
        // the stats row and push the whole page wider than a phone screen.
        className="mx-auto grid w-full max-w-318 grid-cols-1 items-center gap-8 px-4 md:grid-cols-2 md:gap-16 md:px-6"
      >
        <ImageSlot
          label={t.landing.aboutAuthor.imageAlt}
          className="aspect-square md:aspect-10/9"
        />
        <div className="flex min-w-0 flex-col gap-6">
          <h2 className="text-h2 text-foreground whitespace-pre-line">{title}</h2>
          <div className="text-body-md text-text-secondary flex flex-col whitespace-pre-line">
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
          <ul className="grid grid-cols-3 gap-4 pt-6">
            {numbers.items.map((item, index) => {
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
