import type { SiteContent } from '@formula/shared';
import Image from 'next/image';

import { Container } from '@/components/common/container';
import { LinkButton } from '@/components/common/link-button';
import { FxCard } from '@/components/fx/fx-card';
import { Magnetic } from '@/components/fx/magnetic';
import { SplitText } from '@/components/fx/split-text';
import { Reveal } from '@/components/common/reveal';
import { t } from '@/locales';

import { SECTION_IDS } from '@/features/site/constants';

import { PhoneMockup } from '../components/phone-mockup';

/** Іконки належать дизайну: n-та картка завжди має n-ту іконку. */
const ICONS = t.landing.advantages.items.map((item) => item.icon);

type Advantage = SiteContent['advantages']['items'][number] & { icon: string };

function AdvantageCard({ item }: { item: Advantage }) {
  return (
    <FxCard className="bg-card flex flex-1 flex-col gap-4 rounded-2xl p-6">
      <div className="bg-primary/10 flex size-11 items-center justify-center rounded-3xl">
        <Image src={`/landing/icon-${item.icon}.svg`} alt="" width={24} height={24} unoptimized />
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="text-h3 text-foreground">{item.title}</h3>
        <p className="text-body-md text-text-secondary whitespace-pre-line">{item.description}</p>
      </div>
    </FxCard>
  );
}

export function Advantages({ content }: { content: SiteContent['advantages'] }) {
  const { title, cta } = content;
  // Api тримає рівно п'ять карток, під це й намальований цей макет.
  const [first, second, third, fourth, fifth] = content.items.map((item, index) => ({
    ...item,
    icon: ICONS[index] ?? 'grid',
  })) as [Advantage, Advantage, Advantage, Advantage, Advantage];

  return (
    <section id={SECTION_IDS.advantages} data-site-section="advantages" className="scroll-mt-28">
      <Container className="flex flex-col gap-10">
        <Reveal className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-7">
          <SplitText as="h2" onView text={title} className="text-h2 text-foreground max-w-155" />
          <Magnetic className="self-start">
            <LinkButton href="/register">{cta}</LinkButton>
          </Magnetic>
        </Reveal>

        <Reveal group className="grid gap-6 md:grid-cols-3">
          <div className="flex flex-col gap-6">
            <AdvantageCard item={first} />
            <AdvantageCard item={second} />
          </div>
          <div className="flex flex-col gap-6">
            <div className="bg-primary flex h-80 justify-center overflow-hidden rounded-2xl pt-6">
              <PhoneMockup
                alt={t.landing.advantages.previewAlt}
                preview={{
                  name: content.previewName,
                  course: content.previewCourse,
                  toastTitle: content.previewToastTitle,
                  toastBody: content.previewToastBody,
                }}
              />
            </div>
            <AdvantageCard item={third} />
          </div>
          <div className="flex flex-col gap-6">
            <AdvantageCard item={fourth} />
            <AdvantageCard item={fifth} />
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
