import {
  parseResumeData,
  type ResumeData,
} from "@reactive-resume/schema/resume/data";
import { enforceResumeStyle } from "@reactive-resume/schema/resume/policy";
import { hasWriting } from "./model";

export type JourneyState = {
  step: number;
  experience: string;
  inferredExperience?: boolean;
  jobIndex: number;
  educationIndex: number;
  bulletIndex: number;
  lookChosen?: boolean;
  jobDateInputs?: Record<string, [start: string, end: string]>;
  /** Every line of a bullet is its own bullet (since 12-30). Missing: an older draft that is mended once when it opens. */
  bulletsSplit?: boolean;
  complete?: boolean;
  source?: "import";
  sortedOnDevice?: boolean;
  /** The server read failed or timed out, so the device sort ran instead (12-21 ONE_READ). */
  readFellBack?: boolean;
};
export type ResumePatch = {
  /** Only for a copy that was not edited just now (read from the account): when it was. */
  updatedAt?: string;
  hasSavedChanges?: boolean;
  name?: string;
  data: ResumeData;
  journey?: JourneyState;
  remoteId?: string;
  pendingRemoteId?: string;
  syncPending?: boolean;
  remoteUserId?: string;
  /** When the account copy this draft was last in step with was saved; a different one there means another device saved since. */
  remoteSavedAt?: string;
};
export type ResumeListing = {
  id: string;
  name: string;
  updatedAt: string;
  editorUrl?: string;
  journey?: JourneyState;
};
export type SavedResume = {
  hasSavedChanges?: boolean;
  syncPending?: boolean;
  remoteUserId?: string;
  remoteSavedAt?: string;
  journey?: JourneyState;
  remoteId?: string;
  pendingRemoteId?: string;
  id: string;
  name: string;
  data: ResumeData;
  updatedAt: string;
};
/** Why a resume is only on this device right now. The first two can simply be tried again; the last two need a choice. */
export type SaveIssue = "failed" | "signed-out" | "newer-copy" | "other-account";
export type SaveChoice = "retry" | "keep-mine" | "use-account-copy" | "copy-to-my-account";
export interface ResumeStore {
  load(id: string): Promise<SavedResume | null>;
  save(id: string, patch: ResumePatch): Promise<void>;
  list(): Promise<ResumeListing[]>;
  /** False while nothing is written in it yet: such a resume is only open in this tab, it is saved nowhere. */
  kept?: (id: string) => boolean;
  status?: () => string;
  signedIn?: () => boolean;
  subscribe?: (listener: () => void) => () => void;
  flush?: () => Promise<void>;
  /** What keeps this resume from being saved to the account, if anything. */
  issue?: (id: string) => SaveIssue | undefined;
  /** Carries out what the person picked. True: this device now holds the account copy, so the page must open it again. */
  resolve?: (id: string, choice: SaveChoice) => Promise<boolean>;
  /** Supabase access token of the signed-in member, for the server-side Pro check. Guests have none. */
  accessToken?: () => Promise<string | undefined>;
  /** Deletes a resume everywhere this store keeps it and returns what is needed to put it back exactly. */
  remove?: (id: string) => Promise<ResumeSnapshot>;
  restore?: (snapshot: ResumeSnapshot) => Promise<void>;
}
export type ResumeSnapshot = {
  id: string;
  /** Every browser-storage key of this resume with its exact stored text. */
  entries: [string, string][];
  /** Set when an account copy was deleted too. */
  remote?: { userId: string; remoteId: string };
};

const prefix = "atshack.builder.";
const validId = (id: string) => /^[a-zA-Z0-9-]{1,80}$/.test(id);

/** Every storage key that belongs to one resume: the record, its paid-download unlock, and any autosave or backup copy.
 * Only keys whose last parts are exactly atshack.<area>.<id> (or <id>.backup / .autosave / .draft) match, so another
 * resume's keys are never touched, even when an id equals an area name. */
export function resumeKeys(storage: Storage, id: string): string[] {
  const own = new RegExp(
    `^atshack\\.[a-z]+\\.${id}(\\.(backup|autosave|draft|bak)[A-Za-z0-9._-]*)?$`,
  );
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && own.test(key)) keys.push(key);
  }
  return keys;
}

type TabStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** This tab's own memory: it outlives a reload and is gone with the tab. */
function tabStorage(): TabStorage {
  try {
    if (window.sessionStorage) return window.sessionStorage;
  } catch {
    /* blocked by the browser */
  }
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

/** The only module that touches browser storage. Replace this adapter to add another persistence backend.
 * Nothing is saved before something is written: until then a new resume waits in the tab's own memory and is never listed. */
export class LocalResumeStore implements ResumeStore {
  constructor(
    private readonly storage: Storage = window.localStorage,
    private readonly tab: TabStorage = tabStorage(),
  ) {}
  kept = (id: string) => this.storage.getItem(prefix + id) !== null;
  async load(id: string): Promise<SavedResume | null> {
    if (!validId(id)) throw new Error("This resume link is invalid.");
    const value =
      this.storage.getItem(prefix + id) ?? this.tab.getItem(prefix + id);
    if (!value) return null;
    const record = JSON.parse(value) as SavedResume;
    if (
      record.id !== id ||
      typeof record.name !== "string" ||
      typeof record.updatedAt !== "string"
    )
      throw new Error(
        "The saved resume is invalid. Import a JSON backup to recover it.",
      );
    return {
      ...record,
      data: enforceResumeStyle(parseResumeData(record.data)),
    };
  }
  async save(id: string, patch: ResumePatch): Promise<void> {
    if (!validId(id)) throw new Error("This resume link is invalid.");
    const saved = this.storage.getItem(prefix + id);
    const previous = saved ?? this.tab.getItem(prefix + id);
    const name =
      patch.name ??
      (previous
        ? (JSON.parse(previous) as SavedResume).name
        : "Untitled resume");
    const record: SavedResume = {
      ...(previous ? JSON.parse(previous) : {}),
      ...patch,
      id,
      name,
      data: enforceResumeStyle(parseResumeData(patch.data)),
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
    };
    if (saved === null && !hasWriting(record.data)) {
      this.tab.setItem(prefix + id, JSON.stringify(record));
      return;
    }
    this.storage.setItem(prefix + id, JSON.stringify(record));
    this.tab.removeItem(prefix + id);
  }
  async snapshot(id: string): Promise<ResumeSnapshot> {
    if (!validId(id)) throw new Error("This resume link is invalid.");
    return {
      id,
      entries: resumeKeys(this.storage, id).map((key) => [
        key,
        this.storage.getItem(key) ?? "",
      ]),
    };
  }
  async remove(id: string): Promise<ResumeSnapshot> {
    const snapshot = await this.snapshot(id);
    for (const [key] of snapshot.entries) this.storage.removeItem(key);
    this.tab.removeItem(prefix + id);
    return snapshot;
  }
  async restore(snapshot: ResumeSnapshot): Promise<void> {
    for (const [key, value] of snapshot.entries)
      this.storage.setItem(key, value);
  }
  /** What the person sees: a resume with nothing in it (an old one, or one that was cleared) is not listed. */
  async list(): Promise<ResumeListing[]> {
    const result: ResumeListing[] = [];
    for (const record of await this.all())
      if (hasWriting(record.data))
        result.push({
          id: record.id,
          name: record.name,
          journey: record.journey,
          updatedAt: record.updatedAt,
        });
    return result;
  }
  async all(): Promise<SavedResume[]> {
    const result: SavedResume[] = [];
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);
      if (!key?.startsWith(prefix)) continue;
      // A damaged record does not hide other resumes. Opening its own link still reports the error.
      try {
        const record = await this.load(key.slice(prefix.length));
        if (record) result.push(record);
      } catch {
        /* Keep the original record for recovery. */
      }
    }
    return result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}
