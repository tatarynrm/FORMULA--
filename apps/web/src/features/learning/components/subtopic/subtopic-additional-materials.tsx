'use client';

import type { FileMaterial, StudentSubtopic } from '@formula/shared';

import { EmptyState } from '@/components/common/empty-state';
import { Badge } from '@/components/ui/badge';
import { t } from '@/locales';

import { DocumentCard } from './subtopic-materials';

/** PDF and other downloadable study files are grouped in their own tab. */
export function SubtopicAdditionalMaterials({ subtopic }: { subtopic: StudentSubtopic }) {
  const copy = t.learning.subtopic.materials;
  const documents = subtopic.materials.filter(
    (material): material is FileMaterial =>
      material.kind === 'document' && material.source === 'file',
  );

  if (documents.length === 0) {
    return <EmptyState title={copy.emptyTitle} description={copy.emptyDescription} />;
  }

  return (
    <section aria-labelledby="additional-materials-heading" className="flex flex-col gap-4">
      <h2 id="additional-materials-heading" className="text-h3 text-foreground">
        {copy.documentsHeading}
      </h2>
      <ul className="grid gap-3 md:grid-cols-2">
        {documents.map((document) => (
          <li key={document.id}>
            {document.isFree ? (
              <Badge variant="brand" className="mb-2">
                Безкоштовно
              </Badge>
            ) : null}
            <DocumentCard material={document} />
          </li>
        ))}
      </ul>
    </section>
  );
}
