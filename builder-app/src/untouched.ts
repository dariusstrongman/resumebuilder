import type { SavedResume } from "./store";

/** A resume that was opened and left before anything was chosen or written. "Build my resume" uses it again instead of adding
 * another empty one, and it is not offered to continue. Any choice, even only a look, makes it somebody's draft. */
export const isUntouched = (saved: SavedResume | null | undefined) =>
  Boolean(
    saved?.journey &&
      !saved.hasSavedChanges &&
      !saved.journey.complete &&
      !saved.journey.source &&
      !saved.journey.experience &&
      saved.journey.step === 0 &&
      saved.data.metadata.template === "atshack" &&
      !saved.data.basics.name,
  );
