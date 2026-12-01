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

// The texts are edited in the admin panel («Керування сайтом»), so the page is rebuilt in the
// background at most this often (and at once after a save). Must be a literal for Next.js and
// match SITE_CONTENT_REVALIDATE_SECONDS.
export const revalidate = 30;

// The home page inherits description, Open Graph and Twitter card (with the preview picture
// app/opengraph-image.png) from the root layout. A page that defines its own `openGraph` would
// lose that picture, because Next.js replaces the object as a whole, so only title,
// description and canonical are set here.
export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getSiteContent();
  return {
    title: { absolute: seo.title },
    description: seo.description,
    alternates: { canonical: '/' },
  };
}

export default async function LandingPage() {
  const content = await getLandingContent();

  return (
    <>
      <JsonLd data={getLandingStructuredData(content.faq.items)} />
      <SmoothScroll />
      <SiteHeader />
      <main className="flex flex-col gap-20 pt-10 pb-6 md:gap-30">
        <div className="flex flex-col gap-10">
          <Hero content={content.hero} />
          <KeyNumbers content={content.keyNumbers} />
        </div>
        <Advantages content={content.advantages} />
        <LearningFormats content={content.learningFormats} />
        <AboutAuthor content={content.aboutAuthor} numbers={content.keyNumbers} />
        <TrialLessons content={content.trialLessons} />
        <ResultsReviews content={content.resultsReviews} />
        <div className="flex flex-col gap-20">
          <Faq content={content.faq} />
          <SocialBlock content={content.social} />
        </div>
        <Footer />
      </main>
    </>
  );
}
