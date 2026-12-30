import { useEffect, useState } from "react";
import type { ResumeStore, SaveChoice, SaveIssue } from "./store";

const words: Record<SaveIssue, { text: string; choices: { label: string; choice: SaveChoice }[] }> = {
  failed: {
    text: "Your work is safe on this device, but we couldn't save it to your account.",
    choices: [{ label: "Try again", choice: "retry" }],
  },
  "signed-out": {
    text: "Your work is safe on this device. Your sign-in ran out, so it isn't in your account yet.",
    choices: [],
  },
  "newer-copy": {
    text: "This resume was changed on another device. Which one do you want to keep?",
    choices: [
      { label: "Keep this one", choice: "keep-mine" },
      { label: "Use the one from my account", choice: "use-account-copy" },
    ],
  },
  "other-account": {
    text: "This resume was saved under a different account on this computer, so we didn't add it to yours.",
    choices: [{ label: "Save a copy to my account", choice: "copy-to-my-account" }],
  },
};

/** Says in plain words why a resume is only on this device, with buttons that do something about it. */
export function SaveIssueNote({ store, id, beforeRetry }: { store: ResumeStore; id: string; beforeRetry?: () => Promise<void> }) {
  const [issue, setIssue] = useState(() => store.issue?.(id));
  const [busy, setBusy] = useState(false);
  useEffect(() => store.subscribe?.(() => setIssue(store.issue?.(id))), [store, id]);
  if (!issue) return null;
  const { text, choices } = words[issue];
  const pick = async (choice: SaveChoice) => {
    setBusy(true);
    try {
      await beforeRetry?.();
      if (await store.resolve?.(id, choice)) location.reload();
    } finally {
      setBusy(false);
      setIssue(store.issue?.(id));
    }
  };
  return (
    <div className="save-issue" role="status" data-testid="save-issue">
      <span>{text}</span>
      {issue === "signed-out" && (
        <a className="button" href={`/login.html?next=${encodeURIComponent(location.pathname + location.hash)}`}>
          Sign in
        </a>
      )}
      {choices.map(({ label, choice }) => (
        <button key={choice} type="button" disabled={busy} onClick={() => void pick(choice)}>
          {label}
        </button>
      ))}
    </div>
  );
}
