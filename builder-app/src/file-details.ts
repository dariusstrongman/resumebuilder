/** What "Properties" shows: whose resume it is, never the Word library's "Un-named". */
export const paperTitle = (name: string) => `${name.trim()} Resume`.trim();
export const fileDetails = (name: string) => ({
  title: paperTitle(name),
  creator: name.trim(),
  lastModifiedBy: name.trim(),
});
