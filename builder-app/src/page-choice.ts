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
