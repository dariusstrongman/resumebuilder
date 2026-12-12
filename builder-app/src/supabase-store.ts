import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  LocalResumeStore,
  type ResumeStore,
  type ResumePatch,
  type SavedResume,
  type ResumeListing,
  type ResumeSnapshot,
} from "./store";
import { resumeToEditorText } from "./editor-text.mjs";

declare global {
  interface Window {
    SUPABASE_URL?: string;
    SUPABASE_PUBLISHABLE_KEY?: string;
  }
}

/** Local-first persistence. No client, auth refresh, or remote request is made for guests. */
export class SupabaseResumeStore implements ResumeStore {
  private client?: SupabaseClient;
  private userId?: string;
  private message = "Saved on this device";
  private listeners = new Set<() => void>();
  private pending = new Map<string, number>();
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
  status = () => this.message;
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
        this.announce("Saved on this device");
      } else if (changed)
        queueMicrotask(() => {
          void this.adopt().catch(() =>
            this.announce("Saved on this device. Account save failed; retry."),
          );
        });
    });
    if (this.userId) await this.adopt();
  }
  private async adopt() {
    for (const item of await this.local.list()) {
      const record = await this.local.load(item.id);
      // A remote id is scoped to its original account. Never adopt someone else's binding.
      if (
        record &&
        (!record.remoteId ||
          record.syncPending ||
          (record.remoteUserId && record.remoteUserId !== this.userId))
      )
        this.queue(item.id);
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
    if (this.userId) this.queue(id);
    else this.announce("Saved on this device");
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
        const locals = await this.local.list();
        const mapped = new Map<string, string>();
        for (const item of locals) {
          const r = await this.local.load(item.id);
          if (r?.remoteId && (!r.remoteUserId || r.remoteUserId === user))
            mapped.set(r.remoteId, r.id);
        }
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
          if (!this.pending.has(localId)) {
            try {
              const json = row.builder_json;
              await this.local.save(localId, {
                data: json.data ?? json,
                name: row.title || "My resume",
                journey: json.journey,
                remoteId: row.id,
                remoteUserId: user,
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
  private payload(record: SavedResume) {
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
      builder_json: { data: record.data, journey: record.journey },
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
    const { error } = await this.client.from("resumes").upsert({
      id: remote.remoteId,
      user_id: remote.userId,
      ...this.payload(record),
    });
    if (error) {
      // The local copy is back exactly; the normal save path retries the account copy.
      await this.local.save(snapshot.id, { ...record, syncPending: true });
      this.queue(snapshot.id);
    }
  }
  private async writePending() {
    const user = this.userId!,
      client = this.client!;
    try {
      for (const [id, revision] of [...this.pending]) {
        if (this.userId !== user) return;
        const record = await this.local.load(id);
        if (!record) {
          this.pending.delete(id);
          continue;
        }
        const ownBinding = !record.remoteUserId || record.remoteUserId === user;
        const boundId = ownBinding ? record.remoteId : undefined;
        const remoteId =
          boundId ||
          (ownBinding ? record.pendingRemoteId : undefined) ||
          crypto.randomUUID();
        // Persist a stable insertion id BEFORE sending. A retry after an interrupted request cannot duplicate it.
        if (!boundId)
          await this.local.save(id, {
            ...record,
            remoteId: undefined,
            remoteUserId: user,
            pendingRemoteId: remoteId,
          });
        const payload = this.payload(record);
        let result;
        if (boundId)
          result = await client
            .from("resumes")
            .update(payload)
            .eq("id", remoteId)
            .eq("user_id", user)
            .select("id")
            .single();
        else {
          result = await client
            .from("resumes")
            .insert({ id: remoteId, user_id: user, ...payload })
            .select("id")
            .single();
          if (result.error?.code === "23505")
            result = await client
              .from("resumes")
              .update(payload)
              .eq("id", remoteId)
              .eq("user_id", user)
              .select("id")
              .single();
        }
        if (result.error) throw result.error;
        // Merge the binding into the LATEST local data, including edits typed while awaiting the request.
        const latest = await this.local.load(id);
        if (latest)
          await this.local.save(id, {
            ...latest,
            remoteId: result.data!.id,
            remoteUserId: user,
            pendingRemoteId: undefined,
            syncPending: this.pending.get(id) !== revision,
          });
        if (this.pending.get(id) === revision) this.pending.delete(id);
      }
      this.announce(
        this.pending.size
          ? "Saved on this device. Saving to your account..."
          : "Saved to your account",
      );
      if (this.pending.size)
        this.timer = setTimeout(() => {
          void this.flush().catch(() => undefined);
        }, 1500);
    } catch {
      this.announce("Saved on this device. Account save failed; retry.");
      throw new Error(
        "Account save failed. Your resume is saved on this device.",
      );
    }
  }
}
