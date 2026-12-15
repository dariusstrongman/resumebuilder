const monthName =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const date = `(?:\\d{4}|(?:${monthName})\\s+\\d{4}|(?:0[1-9]|1[0-2])/\\d{4})`;
const present = "(?:Present|Current)";
const separator = "(?:\\s*-\\s*|\\s+to\\s+)";
const range = `${date}${separator}(?:${date}|${present})`;
const dateInput = new RegExp(`^(?:${date}|${range})$`, "i");
const presentInput = new RegExp(`^${present}$`, "i");
const dateParts = new RegExp(
  `^(${date})(?:${separator}|\\s*[–—]\\s*)(${date}|${present})$`,
  "i",
);

/** Blank dates are optional. Only an end can stand on its own as Present or Current. */
export function isValidJourneyDate(value: string, allowPresent = false): boolean {
  const text = value.trim();
  return (
    !text || dateInput.test(text) || (allowPresent && presentInput.test(text))
  );
}

export function splitJourneyDateRange(
  value: string,
): [string, string] | undefined {
  const match = dateParts.exec(value.trim());
  if (match) return [match[1], match[2]];
}

/** Normalize only unambiguous English month/year text. Preserve years and other free text. */
export function normalizeTypedDates(value: string): string {
  return value.replace(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{4})\b/gi,
    (_, month: string, year: string) =>
      month[0].toUpperCase() + month.slice(1, 3).toLowerCase() + " " + year,
  );
}
