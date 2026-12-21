import houseMetrics from "./house-metrics.json";

export type HouseLayout = (typeof houseMetrics.layouts)[number];

/**
 * 12-21 PAGE_CHOICE: the nine house presets (0 airy .. 8 tight) come from resume-core via sync-house and are never edited here.
 * Two roomier presets sit after them (9, 10) and are used ONLY when the person picked 2 pages, so the pick visibly changes the
 * resume (larger text, more space) instead of rendering the same PDF as 1 page whenever the content is short.
 */
export const ROOMY_TWO_PAGE: HouseLayout[] = [
  { name: "spacious", body: 12, lh: 1.56, h1: 29, top: 14, h2b: 22, h2a: 8, job: 18, li: 6.5, head: 6 },
  { name: "spacious-", body: 11.75, lh: 1.5, h1: 28, top: 13, h2b: 20.5, h2a: 7.5, job: 16.5, li: 5.75, head: 5.5 },
];
export const houseLayouts: HouseLayout[] = [...houseMetrics.layouts, ...ROOMY_TWO_PAGE];
/** Preset indexes to try, in order, for the page pick: 1 page = airiest that fits 1 page; 2 pages = roomiest that fits 2 pages. */
export const housePresetOrder = (wanted: 1 | 2): number[] =>
  wanted === 2 ? [9, 10, 0, 1, 2, 3, 4, 5, 6, 7, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
