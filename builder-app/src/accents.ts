export const accents = [
  { name: "Navy", hex: "#0B1F3A" },
  { name: "Teal", hex: "#0F766E" },
  { name: "Forest", hex: "#2F6B3B" },
  { name: "Burgundy", hex: "#8A1C3B" },
  { name: "Blue", hex: "#2B4C86" },
  { name: "Copper", hex: "#B4561E" },
] as const;

export function contrastOnWhite(hex: string) {
  const rgb = hex.match(/[a-f\d]{2}/gi)!.map((value) => {
    const s = parseInt(value, 16) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] + 0.05);
}
