/** ONE SWITCH for the free PDF. on: the PDF in the ATSHack look is free, with no account and no watermark; Word and the other
 * looks stay $1. off: everything is back to $1 for every download. After changing it run scripts/builder_offer.py --write
 * (the sentences on the rest of the site) and rebuild the builder. `since` is the day it went live, for the before and after counts. */
export const FREE_PDF: { on: boolean; since: string } = { on: true, since: "2026-12-30" };

export const FREE_LOOK = "atshack";
export const pdfIsFree = (look: string) => FREE_PDF.on && look === FREE_LOOK;

/** The price line on a look's card. Empty when the switch is off: then every look costs the same and the first page says so. */
export const lookPrice = (look: string) =>
  !FREE_PDF.on ? "" : look === FREE_LOOK ? "PDF free, Word $1" : "$1 for PDF and Word";
