const plain = (value: string) =>
  ` ${value.toLowerCase().replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/** The field of study, or "" when the degree already says it ("B.A. Business Administration" + "Business Administration"). */
export function areaBeside(degree: unknown, area: unknown): string {
  const field = typeof area === "string" ? area.trim() : "";
  return field && plain(typeof degree === "string" ? degree : "").includes(plain(field)) ? "" : field;
}
