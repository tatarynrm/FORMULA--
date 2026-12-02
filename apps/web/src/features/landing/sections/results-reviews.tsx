import type { PublicTestimonial, SiteContent } from '@formula/shared';

import { Container } from '@/components/common/container';
import { Reveal } from '@/components/common/reveal';
import { SECTION_IDS } from '@/features/site/constants';
import { LeaveTestimonialButton } from '@/features/testimonials/components/leave-testimonial-button';
import { TestimonialsShowcase } from '@/features/testimonials/components/testimonials-showcase';

/** Опубліковані відгуки і спосіб залишити свій (і гостям, і студентам, що увійшли). */
export function ResultsReviews({
  content,
  testimonials,
}: {
  content: SiteContent['resultsReviews'];
  testimonials?: PublicTestimonial[];
}) {
  const { title, emptyTitle, emptyHint, leaveReviewTitle, leaveReviewHint, leaveReviewCta } =
    content;

  return (
    <section id={SECTION_IDS.reviews} data-site-section="resultsReviews" className="scroll-mt-28">
      <Container className="flex flex-col gap-6">
        <Reveal>
          <TestimonialsShowcase
            initialItems={testimonials}
            title={title}
            emptyTitle={emptyTitle}
            emptyHint={emptyHint}
          />
        </Reveal>

        <Reveal className="bg-card flex flex-col gap-4 rounded-[22px] p-6 md:flex-row md:items-start">
          <div className="flex flex-1 flex-col gap-1">
            <p className="text-h3 text-foreground">{leaveReviewTitle}</p>
            <p className="text-body-md text-text-secondary">{leaveReviewHint}</p>
          </div>
          <LeaveTestimonialButton label={leaveReviewCta} />
        </Reveal>
      </Container>
    </section>
  );
}
