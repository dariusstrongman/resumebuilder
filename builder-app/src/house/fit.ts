import type { PageMap } from "../vendor/pdf/page-map";
import { house, houseLayouts, type HouseChoice } from "./spec";

type Layout = { pages: { height: number }[] };
export type HouseRender = { layout: Layout; pageMap: PageMap };

/** How far down each page the text goes, as a share of the page. */
export const pageFills = (result: HouseRender) =>
  result.pageMap.pages.map((page) => (page.contentBounds?.bottom ?? 0) / page.height);

/** A second page with only a few lines on it reads worse than one full page. */
const FEW_LINES = 0.15;

/**
 * The page the live renderer would choose (look-spec.json holds its sizes, airiest first).
 * One page: the airiest size that fits. Two pages: the size closest to the normal look that keeps every job whole,
 * page 1 full and page 2 real; page 1 then opens up a little when a whole job moved to page 2.
 * With too little text for two pages the one-page result is returned unchanged, so picking 2 pages moves nothing.
 */
export async function fitHouse<R extends HouseRender>(
  render: (choice: HouseChoice) => Promise<R>,
  wanted: 1 | 2,
  /** Headings that need a second line at a size: larger type is only used when it costs no heading its one line. */
  longAt: (index: number) => number = () => 0,
): Promise<{ result: R; choice: HouseChoice }> {
  const done = new Map<string, Promise<R>>();
  const draw = (index: number, air = 0) => {
    const key = `${index}:${air}`;
    let made = done.get(key);
    if (!made) done.set(key, (made = render(air ? { index, air } : { index })));
    return made;
  };
  const least = Math.min(...houseLayouts.flatMap((layout, index) => (layout.body >= 10.5 ? [longAt(index)] : [])));
  const sizes = houseLayouts.map((_, index) => index).filter((index) => longAt(index) <= least);
  const last = sizes.length - 1;
  const airiest = async (pages: number) => {
    // The sizes run from airy to tight, so the first one that fits is found by halving.
    let low = 0,
      high = last;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((await draw(sizes[middle])).pageMap.pages.length <= pages) high = middle;
      else low = middle + 1;
    }
    return { result: await draw(sizes[low]), choice: { index: sizes[low] } as HouseChoice };
  };
  if (wanted === 1) return airiest(1);

  const normal = await draw(house.start);
  if (normal.pageMap.pages.length > 2) return airiest(2);
  if (normal.pageMap.pages.length === 1 || pageFills(normal)[1] < FEW_LINES) {
    const one = await airiest(1);
    if (one.result.pageMap.pages.length === 1 && houseLayouts[one.choice.index].body >= 10) return one;
  }
  const cost = (result: R, index: number) => {
    const fills = pageFills(result);
    if (fills.length !== 2) return Infinity;
    return (
      0.13 * Math.abs(index - house.start) +
      4 * Math.max(0, house.fullPage - fills[0]) +
      4 * Math.max(0, house.realPage - fills[1])
    );
  };
  let best = { index: house.start, cost: cost(normal, house.start) };
  for (const step of [1, -1, 2, -2, 3, -3]) {
    if (best.cost <= 0.13 * Math.abs(step)) break; // nothing further away can be better
    const index = house.start + step;
    const now = cost(await draw(index), index);
    if (now < best.cost) best = { index, cost: now };
  }
  const plain = await draw(best.index),
    [top, bottom] = pageFills(plain);
  // Page 1 ends early because a whole job moved on: open both pages up, as far as page 2 has the room.
  if (best.cost < Infinity && top < house.fullPage) {
    for (const air of [2, 1.2, 0.6]) {
      const opened = await draw(best.index, air),
        fills = pageFills(opened);
      if (fills.length === 2 && fills[0] > top && fills[0] <= 0.957 && Math.abs(fills[1] - bottom) < 0.25)
        return { result: opened, choice: { index: best.index, air } };
    }
  }
  return { result: plain, choice: { index: best.index } };
}
