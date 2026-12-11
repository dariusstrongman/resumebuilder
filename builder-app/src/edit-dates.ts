/** Normalize only unambiguous English month/year text. Preserve years and other free text. */
export function normalizeTypedDates(value: string): string {
  return value.replace(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{4})\b/gi,
    (_, month: string, year: string) =>
      month[0].toUpperCase() + month.slice(1, 3).toLowerCase() + " " + year,
  );
}
