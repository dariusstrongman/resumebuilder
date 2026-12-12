import {
  parseResumeData,
  type ResumeData,
} from "@reactive-resume/schema/resume/data";
import { enforceResumeStyle } from "@reactive-resume/schema/resume/policy";

export type JourneyState = {
  step: number;
  experience: string;
  jobIndex: number;
  educationIndex: number;
  bulletIndex: number;
  complete?: boolean;
  source?: "import";
  sortedOnDevice?: boolean;
};
export type ResumePatch = {
  hasSavedChanges?: boolean;
  name?: string;
  data: ResumeData;
  journey?: JourneyState;
  remoteId?: string;
  pendingRemoteId?: string;
  syncPending?: boolean;
  remoteUserId?: string;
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
  journey?: JourneyState;
  remoteId?: string;
  pendingRemoteId?: string;
  id: string;
  name: string;
  data: ResumeData;
  updatedAt: string;
};
export interface ResumeStore {
  load(id: string): Promise<SavedResume | null>;
  save(id: string, patch: ResumePatch): Promise<void>;
  list(): Promise<ResumeListing[]>;
  status?: () => string;
  signedIn?: () => boolean;
  subscribe?: (listener: () => void) => () => void;
  flush?: () => Promise<void>;
}

const prefix = "atshack.builder.";
const validId = (id: string) => /^[a-zA-Z0-9-]{1,80}$/.test(id);

/** The only module that touches browser storage. Replace this adapter to add another persistence backend. */
export class LocalResumeStore implements ResumeStore {
  constructor(private readonly storage: Storage = window.localStorage) {}
  async load(id: string): Promise<SavedResume | null> {
    if (!validId(id)) throw new Error("This resume link is invalid.");
    const value = this.storage.getItem(prefix + id);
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
    const previous = this.storage.getItem(prefix + id);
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
      updatedAt: new Date().toISOString(),
    };
    this.storage.setItem(prefix + id, JSON.stringify(record));
  }
  async list(): Promise<ResumeListing[]> {
    const result: ResumeListing[] = [];
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);
      if (!key?.startsWith(prefix)) continue;
      // A damaged record does not hide other resumes. Opening its own link still reports the error.
      try {
        const record = await this.load(key.slice(prefix.length));
        if (record)
          result.push({
            id: record.id,
            name: record.name,
            journey: record.journey,
            updatedAt: record.updatedAt,
          });
      } catch {
        /* Keep the original record for recovery. */
      }
    }
    return result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}
