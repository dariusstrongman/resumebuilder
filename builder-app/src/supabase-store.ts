import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  LocalResumeStore,
  type ResumeStore,
  type ResumePatch,
  type SavedResume,
  type ResumeListing,
  type ResumeSnapshot,
  type SaveChoice,
  type SaveIssue,
} from "./store";
import { resumeToEditorText } from "./editor-text.mjs";
import { hasWriting } from "./model";

declare global {
  interface Window {
    SUPABASE_URL?: string;
    SUPABASE_PUBLISHABLE_KEY?: string;
  }
}

type AccountRow = { id: string; title: string | null; builder_json: Record<string, unknown> | null };
const savedAtOf = (row: { builder_json: unknown } | undefined) => {
  const at = (row?.builder_json as { savedAt?: unknown } | null | undefined)?.savedAt;
  return typeof at === "string" ? at : undefined;
};
const isSignInError = (error: { code?: string; message?: string; status?: number }) =>
  error.status === 401 || error.code === "PGRST301" || error.code === "PGRST303" || /jwt|not authenticated/i.test(error.message ?? "");
class SaveStopped extends Error {
  constructor(readonly issue: SaveIssue) {
    super(issue);
  }
}

/** Local-first persistence. No client, auth refresh, or remote request is made for guests. */
export class SupabaseResumeStore implements ResumeStore {
  private client?: SupabaseClient;
  private userId?: string;
  private message = "Saved on this device";
  private listeners = new Set<() => void>();
  private pending = new Map<string, number>();
  /** Resumes that are only on this device, and why. A choice is remembered until the person makes it. */
  private issues = new Map<string, SaveIssue>();
  private timer?: ReturnType<typeof setTimeout>;
  private running?: Promise<void>;
  private ready: Promise<void>;
  constructor(private local = new LocalResumeStore()) {
    this.ready = this.initialize();
    const flush = () => {
      void this.flush().catch(() => undefined);
    };
    addEventListener("pagehide", flush);
    addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });
  }
  kept = (id: string) => this.local.kept(id);
  status = () => this.message;
  issue = (id: string) => this.issues.get(id);
  private stop(id: string, issue: SaveIssue) {
    this.issues.set(id, issue);
    if (issue === "newer-copy" || issue === "other-account") this.pending.delete(id);
    this.announce(
      {
        failed: "Saved on this device, not in your account yet",
        "signed-out": "Saved on this device. Sign in again to save it to your account",
        "newer-copy": "Saved on this device. Your account has a newer copy",
        "other-account": "Saved on this device only",
      }[issue],
    );
  }
  signedIn = () => Boolean(this.userId);
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private announce(message: string) {
    this.message = message;
    this.listeners.forEach((fn) => fn());
  }
  private async initialize() {
    const url = window.SUPABASE_URL,
      key = window.SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return;
    const sessionKey = `sb-${new URL(url).hostname.split(".")[0]}-auth-token`;
    if (!localStorage.getItem(sessionKey)) return;
    this.client = createClient(url, key); // Defaults deliberately share the dashboard auth session.
    const { data, error } = await this.client.auth.getSession();
    if (error) {
      this.announce("Saved on this device. Sign in again to sync.");
      return;
    }
    this.userId = data.session?.user.id;
    this.client.auth.onAuthStateChange((_event, session) => {
      const changed = this.userId !== session?.user.id;
      this.userId = session?.user.id;
      if (!this.userId) {
        this.pending.clear();
        this.issues.clear();
        this.announce("Saved on this device");
      } else if (changed)
        queueMicrotask(() => {
          void this.adopt().catch(() => this.announce("Saved on this device, not in your account yet"));
        });
    });
    if (this.userId) await this.adopt();
  }
  private async adopt() {
    for (const record of await this.local.all()) {
      // A resume with nothing in it is not put into the account.
      if (!record.remoteId && !hasWriting(record.data)) continue;
      // A draft another person saved to their account on this computer stays theirs: it is never sent to this account.
      if (record.remoteUserId && record.remoteUserId !== this.userId) continue;
      if (!record.remoteId || record.syncPending) this.queue(record.id);
    }
    if (!this.pending.size) this.announce("Saved to your account");
    this.listeners.forEach((fn) => fn());
  }
  private queue(id: string) {
    this.pending.set(id, (this.pending.get(id) ?? 0) + 1);
    this.announce("Saved on this device. Saving to your account...");
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      void this.flush().catch(() => undefined);
    }, 1500);
  }
  async save(id: string, patch: ResumePatch) {
    await this.local.save(id, { ...patch, syncPending: true });
    await this.ready;
    if (!this.kept(id)) return;
    if (!this.userId) return this.announce("Saved on this device");
    const owner = (await this.local.load(id))?.remoteUserId;
    if (owner && owner !== this.userId) this.stop(id, "other-account");
    else if (this.issues.get(id) === "newer-copy") this.stop(id, "newer-copy");
    else this.queue(id);
  }
  async resolve(id: string, choice: SaveChoice): Promise<boolean> {
    await this.ready;
    const record = await this.local.load(id);
    if (!record || !this.client || !this.userId) return false;
    this.issues.delete(id);
    if (choice === "copy-to-my-account")
      await this.local.save(id, { ...record, remoteId: undefined, pendingRemoteId: undefined, remoteUserId: this.userId, remoteSavedAt: undefined, syncPending: true });
    else if (choice === "keep-mine" || choice === "use-account-copy") {
      const row = await this.row(record.remoteId);
      if (choice === "use-account-copy" && row?.builder_json) {
        const json = row.builder_json as { data?: SavedResume["data"]; journey?: SavedResume["journey"] };
        await this.local.save(id, { ...record, data: json.data ?? (json as unknown as SavedResume["data"]), journey: json.journey, name: row.title || record.name, remoteSavedAt: savedAtOf(row), syncPending: false });
        this.pending.delete(id);
        this.announce("Saved to your account");
        return true;
      }
      await this.local.save(id, { ...record, remoteSavedAt: savedAtOf(row), syncPending: true });
    }
    this.queue(id);
    await this.flush().catch(() => undefined);
    return false;
  }
  private async row(remoteId: string | undefined): Promise<AccountRow | undefined> {
    if (!remoteId) return undefined;
    const { data, error } = await this.client!.from("resumes")
      .select("id,title,builder_json")
      .eq("id", remoteId)
      .eq("user_id", this.userId!);
    if (error) throw error;
    return (data as AccountRow[])[0];
  }
  async load(id: string): Promise<SavedResume | null> {
    await this.ready;
    return this.local.load(id);
  }
  async list(): Promise<ResumeListing[]> {
    await this.ready;
    if (this.client && this.userId) {
      const user = this.userId;
      const { data, error } = await this.client
        .from("resumes")
        .select("id,title,builder_json,created_at")
        .eq("user_id", user)
        .order("created_at", { ascending: false });
      if (error)
        this.announce(
          "Saved on this device. Account list could not load; reload to retry.",
        );
      else {
        const mapped = new Map<string, string>();
        for (const r of await this.local.all())
          if (r.remoteId && (!r.remoteUserId || r.remoteUserId === user))
            mapped.set(r.remoteId, r.id);
        const legacy: ResumeListing[] = [];
        for (const row of data ?? []) {
          if (!row.builder_json) {
            legacy.push({
              id: row.id,
              name: row.title || "My resume",
              updatedAt: row.created_at,
              editorUrl: `/dashboard/edit/?id=${encodeURIComponent(row.id)}`,
            });
            continue;
          }
          const localId = mapped.get(row.id) || row.id;
          // Pending local edits always win over an older server snapshot.
          if (!this.pending.has(localId) && !this.issues.has(localId)) {
            try {
              const json = row.builder_json,
                savedAt = savedAtOf(row),
                here = await this.local.load(localId);
              // an empty one that an earlier builder saved by only being opened
              if (!here && !hasWriting(json.data ?? json)) continue;
              await this.local.save(localId, {
                // reading the list is not an edit: the newest resume stays the one that was worked on last
                updatedAt: here && here.remoteSavedAt === savedAt ? here.updatedAt : (savedAt ?? row.created_at),
                data: json.data ?? json,
                name: row.title || "My resume",
                journey: json.journey,
                remoteId: row.id,
                remoteUserId: user,
                remoteSavedAt: savedAtOf(row),
                syncPending: false,
              });
            } catch {
              this.announce(
                "An account resume could not be opened. Use its JSON backup.",
              );
            }
          }
        }
        return [...(await this.local.list()), ...legacy];
      }
    }
    return this.local.list();
  }
  async flush(): Promise<void> {
    await this.ready;
    clearTimeout(this.timer);
    if (this.running) {
      await this.running;
      if (this.pending.size) return this.flush();
      return;
    }
    if (!this.client || !this.userId || !this.pending.size) return;
    this.running = this.writePending();
    try {
      await this.running;
    } finally {
      this.running = undefined;
    }
  }
  private payload(record: SavedResume, savedAt: string) {
    return {
      title:
        record.data.basics.name.trim() || record.name.trim() || "My resume",
      target_role: (() => {
        const job = record.data.sections.experience.items.find(
          (j) => !j.hidden,
        );
        return job?.roles?.[0]?.position || job?.position || null;
      })(),
      tailored_resume_text: resumeToEditorText(record.data),
      builder_json: { data: record.data, journey: record.journey, savedAt },
    };
  }
  async accessToken() {
    await this.ready;
    if (!this.client || !this.userId) return undefined;
    const { data } = await this.client.auth.getSession();
    return data.session?.access_token;
  }
  async remove(id: string): Promise<ResumeSnapshot> {
    await this.ready;
    await this.flush().catch(() => undefined);
    const snapshot = await this.local.snapshot(id);
    const record = await this.local.load(id).catch(() => null);
    const user = this.userId;
    // The account copy goes first: if it cannot be deleted, nothing is deleted, so the list never brings the resume back.
    if (
      this.client &&
      user &&
      record?.remoteId &&
      (!record.remoteUserId || record.remoteUserId === user)
    ) {
      const { error } = await this.client
        .from("resumes")
        .delete()
        .eq("id", record.remoteId)
        .eq("user_id", user);
      if (error)
        throw new Error(
          "Could not delete the copy saved to your account. Nothing was deleted.",
        );
      snapshot.remote = { userId: user, remoteId: record.remoteId };
    }
    this.pending.delete(id);
    await this.local.remove(id);
    return snapshot;
  }
  async restore(snapshot: ResumeSnapshot): Promise<void> {
    await this.local.restore(snapshot);
    await this.ready;
    const remote = snapshot.remote;
    if (!remote || !this.client || this.userId !== remote.userId) return;
    const record = await this.local.load(snapshot.id).catch(() => null);
    if (!record) return;
    const savedAt = new Date().toISOString();
    const { error } = await this.client.from("resumes").upsert({
      id: remote.remoteId,
      user_id: remote.userId,
      ...this.payload(record, savedAt),
    });
    if (!error) await this.local.save(snapshot.id, { ...record, remoteSavedAt: savedAt });
    if (error) {
      // The local copy is back exactly; the normal save path retries the account copy.
      await this.local.save(snapshot.id, { ...record, syncPending: true });
      this.queue(snapshot.id);
    }
  }
  /** Writes one draft to the account and returns its row id. Never touches a row somebody else owns or another device changed. */
  private async write(id: string, user: string, savedAt: string): Promise<string> {
    const client = this.client!;
    for (let attempt = 0; ; attempt++) {
      const record = (await this.local.load(id))!;
      if (record.remoteUserId && record.remoteUserId !== user) throw new SaveStopped("other-account");
      const payload = this.payload(record, savedAt);
      if (record.remoteId) {
        // The row is only written when it is still the copy this draft was in step with.
        const mine = client.from("resumes").update(payload).eq("id", record.remoteId).eq("user_id", user);
        const known = record.remoteSavedAt;
        const { data, error } = await (known
          ? mine.eq("builder_json->>savedAt", known)
          : mine.is("builder_json->>savedAt", null)
        ).select("id");
        if (error) throw error;
        if (data.length) return record.remoteId;
        const row = await this.row(record.remoteId);
        if (row) {
          // Another tab of this browser may have saved a moment ago: then the draft here already knows about it.
          const there = savedAtOf(row),
            now = await this.local.load(id);
          if (there === savedAt) return record.remoteId;
          if (attempt < 2 && now?.remoteSavedAt === there) continue;
          throw new SaveStopped("newer-copy");
        }
        // The account copy is gone (deleted there). A draft without a known owner is never handed to this account unasked.
        if (record.remoteUserId !== user) throw new SaveStopped("other-account");
        await this.local.save(id, { ...record, remoteId: undefined, pendingRemoteId: undefined, remoteSavedAt: undefined });
        continue;
      }
      // Persist a stable insertion id BEFORE sending. A retry after an interrupted request cannot duplicate it.
      const remoteId = record.pendingRemoteId ?? crypto.randomUUID();
      await this.local.save(id, { ...record, remoteUserId: user, pendingRemoteId: remoteId });
      const { error } = await client.from("resumes").insert({ id: remoteId, user_id: user, ...payload }).select("id");
      if (!error) return remoteId;
      if (error.code !== "23505" || attempt > 2) throw error;
      // The earlier try did arrive: go on from what is there.
      const row = await this.row(remoteId);
      const latest = (await this.local.load(id))!;
      await this.local.save(id, row
        ? { ...latest, remoteId, pendingRemoteId: undefined, remoteSavedAt: savedAtOf(row) }
        : { ...latest, pendingRemoteId: undefined });
    }
  }
  private async writePending() {
    const user = this.userId!,
      client = this.client!;
    let failed = false;
    for (const [id, revision] of [...this.pending]) {
      if (this.userId !== user) return;
      try {
        const draft = this.kept(id) ? await this.local.load(id) : null;
        // Deleted meanwhile, or emptied again before it ever reached the account: nothing to send.
        if (!draft || (!draft.remoteId && !draft.pendingRemoteId && !hasWriting(draft.data))) {
          this.pending.delete(id);
          continue;
        }
        const { data: auth } = await client.auth.getSession();
        if (!auth.session) throw new SaveStopped("signed-out");
        const savedAt = new Date().toISOString();
        const remoteId = await this.write(id, user, savedAt);
        this.issues.delete(id);
        // Merge the binding into the LATEST local data, including edits typed while awaiting the request.
        const latest = await this.local.load(id);
        if (latest)
          await this.local.save(id, {
            ...latest,
            remoteId,
            remoteUserId: user,
            remoteSavedAt: savedAt,
            pendingRemoteId: undefined,
            syncPending: this.pending.get(id) !== revision,
          });
        if (this.pending.get(id) === revision) this.pending.delete(id);
      } catch (error) {
        failed = true;
        this.stop(
          id,
          error instanceof SaveStopped
            ? error.issue
            : isSignInError(error as { code?: string; message?: string; status?: number })
              ? "signed-out"
              : "failed",
        );
      }
    }
    if (failed) throw new Error("Account save failed. Your resume is saved on this device.");
    this.announce(
      this.pending.size
        ? "Saved on this device. Saving to your account..."
        : "Saved to your account",
    );
    if (this.pending.size)
      this.timer = setTimeout(() => {
        void this.flush().catch(() => undefined);
      }, 1500);
  }
}
