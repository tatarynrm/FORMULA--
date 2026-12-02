interface JsonLdProps {
  data: Record<string, unknown>;
}

/** Структуровані дані для пошукових систем. `<` екранується, щоб JSON не міг закрити тег script. */
export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\u003c') }}
    />
  );
}
