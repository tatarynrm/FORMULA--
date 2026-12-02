import type { SiteContent } from '@formula/shared';

import { t } from '@/locales';

const landing = t.landing;
const preview = landing.advantages.preview;

/**
 * The texts the site shows until an admin changes a section in «Керування сайтом». They come from
 * the dictionary; the type keeps them in step with the editable fields (SITE_SECTIONS).
 */
export const defaultSiteContent: SiteContent = {
  seo: { title: t.meta.title, description: t.meta.description },
  header: {
    advantages: t.site.nav.advantages,
    about: t.site.nav.about,
    formats: t.site.nav.formats,
    reviews: t.site.nav.reviews,
    contacts: t.site.nav.contacts,
  },
  hero: {
    badges: [...landing.hero.badges],
    title: landing.hero.title,
    subtitle: landing.hero.subtitle,
    primaryCta: landing.hero.primaryCta,
    secondaryCta: landing.hero.secondaryCta,
  },
  keyNumbers: { items: landing.keyNumbers.items.map((item) => ({ ...item })) },
  advantages: {
    title: landing.advantages.title,
    cta: landing.advantages.cta,
    items: landing.advantages.items.map(({ title, description }) => ({ title, description })),
    previewName: preview.name,
    previewCourse: preview.course,
    previewToastTitle: preview.toastTitle,
    previewToastBody: preview.toastBody,
  },
  learningFormats: {
    title: landing.learningFormats.title,
    detailsCta: landing.learningFormats.detailsCta,
    items: landing.learningFormats.items.map((item) => ({
      ...item,
      features: [...item.features],
    })),
  },
  aboutAuthor: {
    title: landing.aboutAuthor.title,
    paragraphs: [...landing.aboutAuthor.paragraphs],
    stats: landing.aboutAuthor.stats.map((stat) => ({ ...stat })),
    photoFileId: '',
  },
  trialLessons: {
    title: landing.trialLessons.title,
    cta: landing.trialLessons.cta,
    items: landing.trialLessons.items.map((item) => ({
      ...item,
      durationMode: 'auto' as const,
      videoUrl: '',
      videoFileId: '',
      posterFileId: '',
    })),
  },
  resultsReviews: {
    title: landing.resultsReviews.title,
    emptyTitle: t.testimonials.section.empty,
    emptyHint: t.testimonials.section.emptyHint,
    leaveReviewTitle: landing.resultsReviews.leaveReviewTitle,
    leaveReviewHint: landing.resultsReviews.leaveReviewHint,
    leaveReviewCta: landing.resultsReviews.leaveReviewCta,
  },
  faq: {
    title: landing.faq.title,
    items: landing.faq.questions.map((question) => ({
      question,
      answer: landing.faq.pendingAnswer,
    })),
  },
  social: {
    title: landing.social.title,
    subtitle: landing.social.subtitle,
    open: landing.social.open,
    channels: landing.social.channels.map(({ name, handle, href }) => ({ name, handle, href })),
  },
  footer: {
    description: landing.footer.description,
    navigation: landing.footer.navigation,
    contacts: landing.footer.contacts,
    links: landing.footer.links.map((link) => ({ ...link })),
    socials: landing.footer.socials.map((social) => ({ ...social })),
    rights: landing.footer.rights,
    privacy: landing.footer.privacy,
  },
};
