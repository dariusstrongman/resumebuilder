export const IMPORT_ENDPOINT =
  "https://n8n.stromation.com/webhook/resume-builder-import-v2";
export const IMPORT_LIMIT = 15_000;
export const LIMIT_MESSAGE =
  "Your resume is longer than 15,000 characters. Please trim it or paste the part you want to use.";
export function validateSource(text: string) {
  if (text.length > IMPORT_LIMIT) throw new Error(LIMIT_MESSAGE);
  if (!text.trim()) throw new Error("Please add some resume text first.");
}
