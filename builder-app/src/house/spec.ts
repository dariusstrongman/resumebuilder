import spec from "./look-spec.json";

export type HouseLayout = (typeof spec.layouts)[number];
export const house = spec;
/** Airiest first, tightest last; `house.start` is the normal look. */
export const houseLayouts: HouseLayout[] = spec.layouts;
/** Points of extra gap when page 1 of two pages opens up. */
export type HouseChoice = { index: number; air?: number };

const tables = { regular: spec.widths.regular, bold: spec.widths.bold } as Record<
  "regular" | "bold",
  Record<string, number>
>;
/** Width in points of one line of Arial, the same numbers the live renderer measures with. */
export function textWidth(text: string, size: number, bold = false) {
  const table = tables[bold ? "bold" : "regular"];
  let units = 0;
  for (const letter of text) units += table[letter] ?? 600;
  return (units * size) / 1000;
}

/** Words on each line of a greedy wrap; lines break at spaces and after a hyphen inside a word. */
function lineWords(text: string, size: number, room: number) {
  const lines: number[] = [];
  let words = 0,
    used = 0,
    gap = 0,
    open = false;
  for (const word of text.split(/( )/))
    for (const part of word.split(/(?<=[^\W\d_]-)(?=[^\W\d_])/u)) {
      if (!part) continue;
      const step = textWidth(part, size);
      if (part === " ") {
        gap += step;
        open = false;
        continue;
      }
      if (used && used + gap + step > room) {
        lines.push(words);
        words = used = gap = 0;
        open = false;
      }
      if (!open) words += 1;
      used += gap + step;
      gap = 0;
      open = true;
    }
  return [...lines, words];
}

/** No word stands alone on the last line: the line before it ends one word early, and only that line (the live renderer's rule). */
export function noLoneWord(text: string, size: number, room: number): [string] | [string, string] {
  const lines = lineWords(text, size, room),
    words = text.split(" ");
  if (lines.length < 2 || lines.at(-1) !== 1 || lines.at(-2)! < 3 || words.length < 3) return [text];
  const tail = words.slice(-2);
  if (!tail.every((word) => /[\p{L}\p{N}]/u.test(word)) || textWidth(tail.join(" "), size) > room) return [text];
  const head = words.slice(0, -2).join(" ");
  return [-1, 1].every((slip) => lineWords(head, size, room + slip).length === lines.length - 1)
    ? [head, tail.join(" ")]
    : [text];
}
