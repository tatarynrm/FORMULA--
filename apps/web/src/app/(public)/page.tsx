import type { Metadata } from 'next';

import { JsonLd } from '@/components/common/json-ld';
import { SmoothScroll } from '@/components/common/smooth-scroll';
import { getLandingStructuredData } from '@/features/landing/structured-data';
import { SiteHeader } from '@/features/site/components/site-header';
import { getLandingContent, getSiteContent } from '@/features/site-content/server';
import {
  AboutAuthor,
  Advantages,
  Faq,
  Footer,
  Hero,
  KeyNumbers,
  LearningFormats,
  ResultsReviews,
  SocialBlock,
  TrialLessons,
} from '@/features/landing/sections';
import { getPublicTestimonials } from '@/features/testimonials/server';
import { SITE_NAME } from '@/lib/site';
import { t } from '@/locales';

// The texts are edited in the admin panel («Керування сайтом»), so the page is rebuilt in the
// background at most this often (and at once after a save). Must be a literal for Next.js and
// match SITE_CONTENT_REVALIDATE_SECONDS.
export const revalidate = 30;

// Title, description and link previews follow the texts edited in «Керування сайтом».
export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getSiteContent();
  // A page with its own `openGraph` loses the picture of the root layout, so it is named here.
  const image = { url: '/opengraph-image.png', width: 1200, height: 630, alt: t.meta.ogAlt };
  return {
    title: { absolute: seo.title },
    description: seo.description,
    alternates: { canonical: '/' },
    openGraph: {
      type: 'website',
      locale: 'uk_UA',
      siteName: SITE_NAME,
      url: '/',
      title: seo.title,
      description: seo.description,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title: seo.title,
      description: seo.description,
      images: [{ ...image, url: '/twitter-image.png' }],
    },
  };
}

export default async function LandingPage() {
  const [content, testimonials] = await Promise.all([getLandingContent(), getPublicTestimonials()]);

  return (
    <>
      <JsonLd data={getLandingStructuredData(content)} />
      <SmoothScroll />
      <SiteHeader />
      <main className="flex flex-col gap-20 pt-10 pb-6 md:gap-30">
        <div className="flex flex-col gap-10">
          <Hero content={content.hero} />
          <KeyNumbers content={content.keyNumbers} />
        </div>
        <Advantages content={content.advantages} />
        <LearningFormats content={content.learningFormats} />
        <AboutAuthor content={content.aboutAuthor} />
        <TrialLessons content={content.trialLessons} />
        <ResultsReviews content={content.resultsReviews} testimonials={testimonials} />
        <div className="flex flex-col gap-20">
          <Faq content={content.faq} />
          <SocialBlock content={content.social} />
        </div>
        <Footer />
      </main>
    </>
  );
}
