import type { SiteContent } from '@formula/shared';

import { Container } from '@/components/common/container';
import { LinkButton } from '@/components/common/link-button';
import { Reveal } from '@/components/common/reveal';
import { ScrollCarousel } from '@/components/common/scroll-carousel';
import { SECTION_IDS } from '@/features/site/constants';
import { TrialLessonCard } from './trial-lesson-card';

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
              <TrialLessonCard key={index} item={item} />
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
