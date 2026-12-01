import type { SiteContent } from '@formula/shared';

import { SITE_NAME, SITE_URL, absoluteUrl } from '@/lib/site';
import { t } from '@/locales';

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const PAGE_ID = `${SITE_URL}/#webpage`;

/** Real profile addresses only: a placeholder `#` must not be declared as a profile. */
function profileLinks(content: SiteContent): string[] {
  const links = [...content.social.channels, ...content.footer.socials].map((item) => item.href);
  return [...new Set(links.filter((href) => /^https?:\/\//i.test(href)))];
}

function contactPoint(content: SiteContent): Record<string, string> | null {
  const links = content.footer.socials.map((item) => item.href);
  const email = links.find((href) => href.startsWith('mailto:'))?.slice('mailto:'.length);
  const telephone = links.find((href) => href.startsWith('tel:'))?.slice('tel:'.length);
  if (!email && !telephone) return null;

  return {
    '@type': 'ContactPoint',
    contactType: 'customer support',
    availableLanguage: 'uk',
    ...(email ? { email } : {}),
    ...(telephone ? { telephone } : {}),
  };
}

/**
 * schema.org graph for the landing page: the school, the website, this page, the learning formats
 * and the FAQ. Every text is the one visible on the page (and edited in «Керування сайтом»).
 */
export function getLandingStructuredData(content: SiteContent): Record<string, unknown> {
  // Only questions that really have an answer are offered to search engines.
  const answered = content.faq.items.filter((item) => item.answer !== t.landing.faq.pendingAnswer);
  const sameAs = profileLinks(content);
  const contact = contactPoint(content);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'EducationalOrganization',
        '@id': ORGANIZATION_ID,
        name: SITE_NAME,
        description: content.seo.description,
        url: SITE_URL,
        image: absoluteUrl('/opengraph-image.png'),
        logo: {
          '@type': 'ImageObject',
          url: absoluteUrl('/icon-512.png'),
          width: 512,
          height: 512,
        },
        ...(sameAs.length > 0 ? { sameAs } : {}),
        ...(contact ? { contactPoint: contact } : {}),
      },
      {
        '@type': 'WebSite',
        '@id': WEBSITE_ID,
        url: SITE_URL,
        name: SITE_NAME,
        description: content.seo.description,
        inLanguage: 'uk',
        publisher: { '@id': ORGANIZATION_ID },
      },
      {
        '@type': 'WebPage',
        '@id': PAGE_ID,
        url: SITE_URL,
        name: content.seo.title,
        description: content.seo.description,
        inLanguage: 'uk',
        isPartOf: { '@id': WEBSITE_ID },
        about: { '@id': ORGANIZATION_ID },
      },
      {
        '@type': 'ItemList',
        name: content.learningFormats.title,
        itemListElement: content.learningFormats.items.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'Service',
            name: `${t.meta.serviceName}: ${item.name}`,
            description: item.description,
            provider: { '@id': ORGANIZATION_ID },
          },
        })),
      },
      ...(answered.length > 0
        ? [
            {
              '@type': 'FAQPage',
              mainEntity: answered.map((item) => ({
                '@type': 'Question',
                name: item.question,
                acceptedAnswer: { '@type': 'Answer', text: item.answer },
              })),
            },
          ]
        : []),
    ],
  };
}
