export type PageChoiceValue = 1 | 2;

export function pageChoiceNote(choice: PageChoiceValue, renderedPages: number) {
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
