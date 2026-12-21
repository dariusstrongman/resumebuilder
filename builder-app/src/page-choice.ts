export type PageChoiceValue = 1 | 2;

/** overLines: about how many lines spill past the picked page count, from the page map (null when unknown). */
export function pageChoiceNote(
  choice: PageChoiceValue,
  renderedPages: number,
  overLines?: number | null,
) {
  const over = overLines && overLines > 0 ? Math.round(overLines) : 0;
  if (over && choice === 1 && renderedPages >= 2)
    return `Even at the tightest spacing this is about ${over} ${over === 1 ? "line" : "lines"} too long for 1 page. Cut ${over === 1 ? "that line" : "a few lines"} or pick 2 pages.`;
  if (over && choice === 2 && renderedPages > 2)
    return `Even at the tightest spacing this is about ${over} ${over === 1 ? "line" : "lines"} too long for 2 pages. Cut ${over === 1 ? "that line" : "a few lines"}.`;
  if (choice === 2 && renderedPages === 1)
    return "You don't have enough for two pages yet";
  if (choice === 1 && renderedPages >= 2)
    return `This runs onto ${renderedPages} pages. Cut a few lines or pick 2 pages.`;
  if (choice === 2 && renderedPages > 2)
    return `This runs onto ${renderedPages} pages. Cut a few lines to fit 2 pages.`;
  return "";
}

/** PAGE_CHOICE (12-10 rule): the page count the house fit aims for, 2 only when the person picked 2 pages, otherwise 1. */
export const housePageTarget = (data: unknown): PageChoiceValue =>
  (data as { pageChoice?: unknown } | null)?.pageChoice === 2 ? 2 : 1;
