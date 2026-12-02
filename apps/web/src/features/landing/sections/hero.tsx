import type { SiteContent } from '@formula/shared';

import { Container } from '@/components/common/container';
import { LinkButton } from '@/components/common/link-button';
import { Magnetic } from '@/components/fx/magnetic';
import { Parallax } from '@/components/fx/parallax';
import { SplitText } from '@/components/fx/split-text';
import { Badge } from '@/components/ui/badge';
import { t } from '@/locales';

import { HeroArt } from '../components/hero-art';

export function Hero({ content }: { content: SiteContent['hero'] }) {
  const { badges, title, subtitle, primaryCta, secondaryCta } = content;
  // Те саме, що в бейджах, але колом: так печатка лишається в тему без окремих текстів.
  const sealText = `${badges.join(' · ')} · `;

  return (
    <Container
      data-site-section="hero"
      className="hero-stagger grid items-center gap-8 md:min-h-150 md:grid-cols-2 md:gap-16"
    >
      <div className="hero-stagger flex flex-col items-start gap-7">
        <ul className="flex flex-wrap gap-2">
          {badges.map((badge, index) => (
            <li key={index}>
              <Badge variant="brand">{badge}</Badge>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-4">
          <SplitText as="h1" text={title} delay={180} className="text-h1 text-foreground" />
          <p className="text-body-xl text-text-secondary whitespace-pre-line">{subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Magnetic>
            <LinkButton href="/register">{primaryCta}</LinkButton>
          </Magnetic>
          <Magnetic>
            <LinkButton href="/register" variant="secondary">
              {secondaryCta}
            </LinkButton>
          </Magnetic>
        </div>
      </div>
      <Parallax speed={0.04}>
        <HeroArt label={t.landing.hero.imageAlt} sealText={sealText} />
      </Parallax>
    </Container>
  );
}
