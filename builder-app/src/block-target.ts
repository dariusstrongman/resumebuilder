import type { PageMap, PageMapTarget } from "./vendor/pdf/page-map";

/** field: one box of the basics to land in, when that box is what is missing. */
export type BlockTarget = { sectionId: string; itemId?: string; field?: string };

export const blockFlashMs = 1600;

export function sameBlock(a: BlockTarget | null, b: BlockTarget | null) {
  return a?.sectionId === b?.sectionId && a?.itemId === b?.itemId;
}

export function targetForNode(node: PageMapTarget): BlockTarget {
  if (node.kind === "header") return { sectionId: "basics" };
  if (node.kind === "item")
    return { sectionId: node.sectionId, itemId: node.itemId };
  return { sectionId: node.sectionId };
}

export function nodesForTarget(pageMap: PageMap, target: BlockTarget) {
  const matching = pageMap.nodes.filter((node) =>
    sameBlock(targetForNode(node), target),
  );
  if (matching.length || !target.itemId) return matching;
  return pageMap.nodes.filter(
    (node) => node.kind === "section" && node.sectionId === target.sectionId,
  );
}

export function inflateBox(
  box: { left: number; top: number; width: number; height: number },
  page: { width: number; height: number },
  padX: number,
  padY: number,
) {
  const left = Math.min(page.width, Math.max(0, box.left - padX));
  const top = Math.min(page.height, Math.max(0, box.top - padY));
  const right = Math.min(page.width, Math.max(0, box.left + box.width + padX));
  const bottom = Math.min(page.height, Math.max(0, box.top + box.height + padY));
  return { left, top, width: right - left, height: bottom - top };
}

export function scrollTopToReveal(
  boxTop: number,
  boxHeight: number,
  viewTop: number,
  viewHeight: number,
  margin: number,
): number | null {
  const boxBottom = boxTop + boxHeight;
  if (boxTop >= viewTop && boxBottom <= viewTop + viewHeight) return null;

  // Leave room for the whole block when the requested margin would clip it.
  const inset =
    boxHeight > viewHeight
      ? margin
      : Math.min(margin, (viewHeight - boxHeight) / 2);
  const top = Math.max(
    0,
    boxTop < viewTop || boxHeight > viewHeight
      ? boxTop - inset
      : boxBottom + inset - viewHeight,
  );
  return top === viewTop ? null : top;
}

export function overflowLines(
  pageMap: PageMap | undefined,
  choice: number,
  lineHeight: number,
): number | null {
  if (!pageMap || !Number.isFinite(lineHeight) || lineHeight <= 0) return null;
  let height = 0;
  for (const { contentBounds } of pageMap.pages.slice(choice)) {
    if (!contentBounds) return null;
    height += contentBounds.bottom - contentBounds.top;
  }
  return height / lineHeight;
}
