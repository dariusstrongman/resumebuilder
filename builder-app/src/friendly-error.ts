import "../../assets/friendly-error.js";

// The classic site and the Builder use the same NO_RAW_ERROR_TEXT policy.
export const ATSFriendlyError = (
  globalThis as typeof globalThis & {
    ATSFriendlyError: (error: unknown, context: string) => string;
  }
).ATSFriendlyError;
