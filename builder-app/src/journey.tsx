import { SaveIssueNote } from "./save-issue";
import {
  isValidJourneyDate,
  normalizeTypedDates,
  splitJourneyDateRange,
} from "./edit-dates";
import { splitBullet } from "./bullet-lines";
import {
  bulletStarters,
  hasBlanks,
  resumeRoleTitle,
  resumeSkillEvidence,
  suggestedSkills,
} from "./writing-help";
import {
  useEffect,
  useId,
  useRef,
  useState,
  Children,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import type {
  ResumeData,
  ExperienceItem,
  EducationItem,
} from "./vendor/schema/resume/data";
import { LookPicker } from "./look-picker";
import { JourneyPreview } from "./journey-preview";
import {
  createEntry,
  hasResumeItemContent,
  hasRichTextContent,
  htmlToText,
  textToHtml,
} from "./model";
import type { JourneyState, ResumeStore, SavedResume } from "./store";
import { DownloadButton, DownloadDialog } from "./download-dialog";
import { countDownload, resumeFile, saveFile } from "./export-file";
import { FREE_LOOK, FREE_PDF, pdfIsFree } from "./offer";
import { looksCovered } from "./paywall";
import { sendToTailor } from "./tailor-handoff";
import { contactHint, downloadMissingText, downloadReadiness } from "./readiness";
import { splitImportDates } from "./import/map";
import { RepeatableEntry } from "./repeatable-entry";
import {
  applyCareerStage,
  careerStages,
  JOURNEY_STEPS,
  journeyStepNumber,
  contactRequirements,
  journeyStepOrder,
  REVIEW_HEADING,
} from "./journey-rules";
import { accents } from "./accents";

/** Signed-out nudge shown in page content (the shared menu bar carries Sign in / Account). */
export function SignInNudge({ store }: { store: ResumeStore }) {
  const [, refresh] = useState(0);
  useEffect(() => store.subscribe?.(() => refresh((n) => n + 1)), [store]);
  if (store.signedIn?.()) return null;
  return (
    <p className="signin-nudge">
      <a href="/login.html?next=/builder/">Sign in to keep this resume</a> on
      any device.
    </p>
  );
}
const headings = [
  "Where are you in your career?",
  "Choose your resume's look",
  "How can employers reach you?",
  "Add your work history",
  "Write about your work",
  "Add your education",
  "Which skills do you bring?",
  "Write your summary",
  REVIEW_HEADING,
];
const stepNames = [
  "career",
  "look",
  "contact",
  "work-history",
  "work-bullets",
  "education",
  "skills",
  "summary",
  "review",
];
const initialJourney: JourneyState = {
  step: 0,
  experience: "",
  jobIndex: 0,
  educationIndex: 0,
  bulletIndex: 0,
  bulletsSplit: true,
};
/** Step 9 order: missing required items, then complete ones, then optional ones not set. */
function rank(item: { complete: boolean; optional?: boolean }) {
  return item.complete ? 1 : item.optional ? 2 : 0;
}
function StatusIcon({ state }: { state: "done" | "todo" | "optional" }) {
  return (
    <svg
      className={`status-icon status-${state}`}
      viewBox="0 0 20 20"
      aria-hidden="true"
    >
      {state === "done" ? (
        <>
          <circle cx="10" cy="10" r="10" />
          <path
            d="m5.8 10.3 2.8 2.8 5.6-6"
            fill="none"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : state === "todo" ? (
        <>
          <circle cx="10" cy="10" r="10" />
          <path
            d="M10 5v6.2"
            fill="none"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="10" cy="14.6" r="1.3" className="status-dot" />
        </>
      ) : (
        <>
          <circle cx="10" cy="10" r="8.9" fill="none" strokeWidth="2.2" />
          <path
            d="M6.5 10h7"
            fill="none"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
function Field({
  label,
  wide = false,
  error,
  errorId,
  hint,
  children,
}: {
  label: string;
  wide?: boolean;
  error?: string;
  errorId?: string;
  hint?: string;
  children: ReactNode;
}) {
  const generatedId = useId();
  const id = errorId ?? generatedId;
  return (
    <label className={wide ? "field wide" : "field"}>
      <span>{label}</span>
      {Children.map(children, (child) =>
        isValidElement(child)
          ? cloneElement(child as ReactElement<Record<string, unknown>>, {
              "aria-label": label,
              ...(error && { "aria-invalid": true, "aria-describedby": id }),
            })
          : child,
      )}
      {error && (
        <span className="journey-field-error" id={id}>
          {error}
        </span>
      )}
      {!error && hint && (
        <span className="journey-field-hint" role="status">
          {hint}
        </span>
      )}
    </label>
  );
}

function DateField({
  label,
  value,
  placeholder,
  allowPresent = false,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  allowPresent?: boolean;
  onChange: (value: string) => void;
}) {
  const valid = isValidJourneyDate(value, allowPresent);
  return (
    <Field
      label={label}
      error={valid ? undefined : "Use a year like 2021 or a month like Mar 2021"}
    >
      <input
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => {
          const normalized = normalizeTypedDates(value);
          if (valid && normalized !== value) onChange(normalized);
        }}
      />
    </Field>
  );
}

export function Journey({
  initial,
  store,
  onFinish,
}: {
  initial: SavedResume;
  store: ResumeStore;
  onFinish: () => void;
}) {
  const [data, setData] = useState(initial.data);
  const [journey, setJourney] = useState(() => {
    const saved = initial.journey ?? initialJourney;
    return saved.step === 4 && !initial.data.sections.experience.items.length
      ? { ...saved, step: 5 }
      : saved;
  });
  const [skill, setSkill] = useState("");
  const [error, setError] = useState("");
  const hasInitialChoice = store.kept?.(initial.id) !== false && Boolean(
    initial.hasSavedChanges ||
    initial.journey?.experience ||
    initial.journey?.source,
  );
  const savedChange = useRef(hasInitialChoice);
  const [status, setStatus] = useState(
    hasInitialChoice ? store.status?.() || "Saved on this device" : "",
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const trackedStep = useRef<number>(undefined);
  const contactErrorId = useId();
  const jobs = data.sections.experience.items;
  const education = data.sections.education.items;
  const stepOrder = journeyStepOrder(jobs.length);
  const position = stepOrder.indexOf(journey.step);
  const nextStep = stepOrder[position + 1];
  const previousStep = stepOrder[position - 1];
  // Jobs and what you did in them count as one step, so the total is the same with or without work history.
  const visibleStep = journeyStepNumber(journey.step);
  const stepTotal = JOURNEY_STEPS;
  useEffect(() => {
    if (trackedStep.current === journey.step) return;
    trackedStep.current = journey.step;
    window.ATSAnalytics?.track("builder_step", {
      step: visibleStep,
      step_name: stepNames[journey.step],
      source: journey.source ?? "scratch",
    });
  }, [journey.step, journey.source, visibleStep]);
  const latest = useRef({ data, journey });
  latest.current = { data, journey };
  const save = async () => {
    const current = latest.current;
    if (
      !savedChange.current &&
      current.data === initial.data &&
      current.journey === initial.journey
    )
      return true;
    try {
      await store.save(initial.id, {
        hasSavedChanges: true,
        name: current.data.basics.name || "My resume",
        ...current,
      });
      setError("");
      // Nothing written yet: nothing was saved, and nothing says so.
      savedChange.current = store.kept?.(initial.id) !== false;
      setStatus(
        savedChange.current ? store.status?.() || "Saved on this device" : "",
      );
      return true;
    } catch {
      setError(
        "Could not save your changes. Keep this page open and try again.",
      );
      return false;
    }
  };
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const timer = setTimeout(() => {
      void saveRef.current();
    }, 200);
    return () => clearTimeout(timer);
  }, [data, journey]);
  useEffect(() => {
    const flush = () => {
      void saveRef
        .current()
        .then(() => store.flush?.())
        .catch(() => undefined);
    };
    addEventListener("pagehide", flush);
    const visibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    addEventListener("visibilitychange", visibility);
    return () => {
      flush();
      removeEventListener("pagehide", flush);
      removeEventListener("visibilitychange", visibility);
    };
  }, [store]);
  useEffect(
    () =>
      store.subscribe?.(
        () =>
          savedChange.current &&
          setStatus(store.status?.() || "Saved on this device"),
      ),
    [store],
  );
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    document.querySelector(".journey-main")?.scrollTo(0, 0);
  }, [
    journey.step,
    journey.jobIndex,
    journey.educationIndex,
    journey.bulletIndex,
  ]);
  const change = (fn: (draft: ResumeData) => void) =>
    setData((previous) => {
      const draft = structuredClone(previous);
      fn(draft);
      return draft;
    });
  const move = async (step: number) => {
    if (journey.step === 6 && skill.trim()) addSkills();
    if (await save()) setJourney((j) => ({ ...j, step }));
  };
  // Download pressed too early: the reason lights up and is read out; a missing name or email opens its step with the cursor in the box.
  const [blockedPress, setBlockedPress] = useState(0);
  const downloadBlocked = async (missing: string[]) => {
    setBlockedPress((n) => n + 1);
    const field = missing.includes("your name")
      ? "name"
      : missing.includes("email or phone")
        ? "email"
        : "";
    if (!field) return;
    await move(2);
    setTimeout(
      () =>
        document
          .querySelector<HTMLElement>(`.journey-main [data-basic="${field}"]`)
          ?.focus(),
      60,
    );
  };
  const job = jobs[journey.jobIndex];
  const school = education[journey.educationIndex];
  const bulletJob = jobs[journey.bulletIndex];
  const bullets = bulletJob
    ? htmlToText(bulletJob.description)
        .split("\n")
        .filter(Boolean)
        .map((b) => b.replace(/^[-*] /, ""))
    : [];
  const addJob = () => {
    change((d) => {
      d.sections.experience.items.push(
        createEntry("experience") as ExperienceItem,
      );
    });
    setJourney((j) => ({ ...j, jobIndex: jobs.length }));
  };
  const addEducation = () => {
    const unused = education.findIndex((item) => !hasResumeItemContent(item));
    if (unused >= 0) {
      setJourney((j) => ({ ...j, educationIndex: unused }));
      return;
    }
    change((d) => {
      d.sections.education.items.push(
        createEntry("education") as EducationItem,
      );
    });
    setJourney((j) => ({ ...j, educationIndex: education.length }));
  };
  const jobField = (field: keyof ExperienceItem, value: string) =>
    change((d) => {
      const item = d.sections.experience.items[journey.jobIndex];
      (item as unknown as Record<string, unknown>)[field] = value;
      if (field === "period") item.dates = undefined;
    });
  const eduField = (field: keyof EducationItem, value: string) =>
    change((d) => {
      const item = d.sections.education.items[journey.educationIndex];
      (item as unknown as Record<string, unknown>)[field] = value;
      if (field === "period") item.dates = undefined;
    });
  const jobDates = (item: ExperienceItem) =>
    journey.jobDateInputs?.[item.id] ??
    splitJourneyDateRange(item.period) ??
    splitImportDates(item.period);
  const [jobStart, jobEnd] = job ? jobDates(job) : ["", ""];
  const jobIsCurrent = /^(Present|Current)$/i.test(jobEnd.trim());
  const setJobDates = (item: ExperienceItem, start: string, end: string) => {
    jobField("period", [start.trim(), end.trim()].filter(Boolean).join(" - "));
    setJourney((j) => ({
      ...j,
      jobDateInputs: { ...j.jobDateInputs, [item.id]: [start, end] },
    }));
  };
  const jobDatesInvalid = (item: ExperienceItem) => {
    const [start, end] = jobDates(item);
    return !isValidJourneyDate(start) || !isValidJourneyDate(end, true);
  };
  const skills = data.sections.skills.items[0]?.keywords ?? [];
  const skillSuggestions =
    journey.step === 6
      ? suggestedSkills(
          resumeRoleTitle(data),
          resumeSkillEvidence(data, htmlToText),
        )
      : null;
  const reviewSkills = data.sections.skills.items
    .filter((item) => !item.hidden)
    .flatMap((item) => item.keywords)
    .filter((value) => value.trim());
  function addSkills(value = skill) {
    const values = value
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!values.length) return;
    change((d) => {
      if (!d.sections.skills.items.length) {
        const entry = createEntry(
          "skills",
        ) as ResumeData["sections"]["skills"]["items"][number];
        entry.name = "Skills";
        d.sections.skills.items.push(entry);
      }
      // B-008: "Excel" and "excel" are one skill; the first spelling typed wins.
      const seen = new Set<string>();
      d.sections.skills.items[0].keywords = [
        ...d.sections.skills.items[0].keywords,
        ...values,
      ].filter((k) => {
        const key = k.trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    });
    setSkill("");
  }
  const putBullets = (lines: string[]) =>
    change((d) => {
      d.sections.experience.items[journey.bulletIndex].description = textToHtml(
        lines
          .filter((line) => line.trim())
          .map((line) => "- " + line)
          .join("\n"),
      );
    });
  // Keep empty bullet rows as editable local form state without inserting any suggested text.
  const bulletFocus = useRef<{ row: number; at: number }>(undefined);
  const [bulletLines, setBulletLines] = useState<string[]>(
    bullets.length ? bullets : [""],
  );
  useEffect(() => {
    const entry =
      latest.current.data.sections.experience.items[journey.bulletIndex];
    const lines = entry
      ? htmlToText(entry.description)
          .split("\n")
          .filter(Boolean)
          .map((b) => b.replace(/^[-*] /, ""))
      : [];
    setBulletLines(lines.length ? lines : [""]);
  }, [journey.bulletIndex, journey.step]);
  useEffect(() => {
    if (
      journey.step === 5 &&
      !latest.current.data.sections.education.items.length
    ) {
      change((d) => {
        if (d.sections.education.items.length === 0) {
          d.sections.education.items.push(createEntry("education") as EducationItem);
        }
      });
    }
  }, [journey.step]);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [downloadKind, setDownloadKind] = useState<"PDF" | "DOCX">("PDF");
  const [freePdf, setFreePdf] = useState<"" | "busy" | "done" | "failed" | "tailor-failed">("");
  const covered = looksCovered(initial.id);
  const look = data.metadata.template;
  const downloadFile = async (kind: "PDF" | "DOCX", free: boolean) => {
    try {
      saveFile(
        await resumeFile(kind, data),
        `${data.basics.name || "My resume"}.${kind.toLowerCase()}`,
      );
    } catch {
      return false;
    }
    countDownload(kind, look, free);
    return true;
  };
  const openDownload = (kind: "PDF" | "DOCX") => {
    if (!downloadReadiness(data).ready) return;
    setDownloadKind(kind);
    setDownloadOpen(true);
  };
  const { hasName, hasContact } = contactRequirements(data.basics);
  const readyToDownload = hasName && hasContact;
  const contactBlocked = journey.step === 2 && !readyToDownload;
  const workDatesBlocked = journey.step === 3 && jobs.some(jobDatesInvalid);
  const educationDatesBlocked =
    journey.step === 5 &&
    education.some((item) => !isValidJourneyDate(item.period));
  const stepHasData = [
    Boolean(journey.experience),
    Boolean(
      journey.lookChosen ||
      data.metadata.template !== "atshack" ||
      data.metadata.design.colors.primary !== accents[0].hex,
    ),
    hasResumeItemContent(data.basics),
    jobs.some(hasResumeItemContent),
    jobs.some((item) => hasRichTextContent(item.description)),
    education.some(hasResumeItemContent),
    Boolean(skill.trim()) ||
      data.sections.skills.items.some(hasResumeItemContent),
    hasRichTextContent(data.summary.content) ||
      data.customSections.some(
        (section) => section.title.trim() || section.items.some(hasResumeItemContent),
      ),
    true,
  ][journey.step];
  const careerBlocked = journey.step === 0 && !stepHasData;
  const nextBlocked =
    careerBlocked || contactBlocked || workDatesBlocked || educationDatesBlocked;
  const nextJob = journey.step === 4 && journey.bulletIndex < jobs.length - 1;
  const canSkip = nextStep !== undefined && journey.step !== 2 && !stepHasData;
  const readiness = journey.step === 8 ? downloadReadiness(data) : undefined;
  const downloadReason = readiness && !readiness.ready
    ? downloadMissingText(readiness.missing)
    : undefined;
  const reviewItems: {
    text: string;
    step: number;
    complete: boolean;
    optional?: boolean;
    job?: string;
  }[] = [
    {
      text: data.basics.name.trim() ? "Name: complete" : "Add your name",
      step: 2,
      complete: !!data.basics.name.trim(),
    },
    {
      text:
        data.basics.email.trim() || data.basics.phone.trim()
          ? "Contact details: complete"
          : "Add an email or phone number",
      step: 2,
      complete: !!(data.basics.email.trim() || data.basics.phone.trim()),
    },
    {
      text: data.basics.headline.trim()
        ? `Job title you want: ${data.basics.headline}`
        : "Job title you want: not set",
      step: 2,
      complete: !!data.basics.headline.trim(),
      optional: true,
    },
    ...(jobs.some((j) => !j.hidden && hasResumeItemContent(j))
      ? []
      : [
          {
            text: "No work history yet",
            step: 3,
            complete: false,
            optional: true,
          },
        ]),
    ...jobs
      .filter(
        (j) =>
          !j.hidden &&
          [j.position, j.company, htmlToText(j.description)].some((v) =>
            v.trim(),
          ),
      )
      .flatMap((j) => {
        const text = htmlToText(j.description);
        const count = text
          .split("\n")
          .filter(
            (line) =>
              /^[-*] /.test(line.trim()) &&
              line.trim().length > 2 &&
              !hasBlanks(line),
          ).length;
        const title = j.position || j.company || "your job";
        return [
          ...(hasBlanks(text)
            ? [
                {
                  text: `Fill the blanks in ${title}`,
                  step: 4,
                  job: j.id,
                  complete: false,
                },
              ]
            : []),
          {
            text:
              count < 3
                ? `Add ${3 - count} more ${3 - count === 1 ? "bullet" : "bullets"} to ${title}`
                : `${title}: ${count} bullets complete`,
            step: 4,
            job: j.id,
            complete: count >= 3,
          },
        ];
      }),
    {
      text: htmlToText(data.summary.content).trim()
        ? "Summary: complete"
        : "Add a summary",
      step: 7,
      complete: !!htmlToText(data.summary.content).trim(),
    },
    {
      text: reviewSkills.length
        ? `Skills: ${reviewSkills.length} added`
        : "Add your skills",
      step: 6,
      complete: !!reviewSkills.length,
    },
    {
      text: education.filter((e) => !e.hidden && (e.school || e.degree)).length
        ? `Education: ${education.filter((e) => !e.hidden && (e.school || e.degree)).length} added`
        : "Education: none added",
      step: 5,
      complete: education.some((e) => !e.hidden && (e.school || e.degree)),
      optional: true,
    },
  ].sort((a, b) => rank(a) - rank(b));

  // After the free PDF: one line, in the card on a wide screen and in the preview strip on a phone.
  const afterFree = freePdf && freePdf !== "busy" && pdfIsFree(look) && (
    <span className="after-free" role="status">
      {freePdf === "failed" ? (
        "The PDF could not be made. Your resume is saved. Try again."
      ) : (
        <>
          {freePdf === "tailor-failed"
            ? "The Tailor couldn’t open your resume. Try again."
            : "Applying to a certain job?"}{" "}
          <button
            type="button"
            onClick={async () => {
              try {
                if (!(await save())) return;
                await store.flush?.();
                await sendToTailor(data);
              } catch {
                setFreePdf("tailor-failed");
              }
            }}
          >
            Tailor it for $1
          </button>
        </>
      )}
    </span>
  );

  async function openBuilder() {
    const completed = { ...journey, complete: true };
    setJourney(completed);
    latest.current = { data, journey: completed };
    if (await save()) onFinish();
  }

  return (
    <div
      className={`journey-shell ${journey.step === 8 ? "journey-review" : ""}`}
    >
      {downloadOpen && (
        <DownloadDialog
          data={data}
          name={data.basics.name || "My resume"}
          format={downloadKind}
          resumeId={initial.id}
          store={store}
          onBeforePay={async () => {
            if (!(await save()))
              throw new Error("Your resume could not be saved. Try again.");
            await store.flush?.();
          }}
          onClose={() => setDownloadOpen(false)}
          onDownload={downloadFile}
          onUseFreeLook={() =>
            change((draft) => {
              draft.metadata.template = FREE_LOOK;
            })
          }
        />
      )}
      <main
        className={`journey-main ${journey.step === 1 ? "journey-look-layout" : ""}`}
      >
        <SaveIssueNote store={store} id={initial.id} />
        <div className="journey-progress">
          <div className="progress-meta">
            <span>Build my resume</span>
            <span className="progress-right">
              <span className="journey-save" role="status">
                {status}
              </span>
              <span>Step {visibleStep} of {stepTotal}</span>
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Resume progress"
            aria-valuemin={0}
            aria-valuemax={stepTotal}
            aria-valuenow={visibleStep}
            aria-valuetext={`Step ${visibleStep} of ${stepTotal}`}
          >
            <div style={{ width: `${(visibleStep / stepTotal) * 100}%` }} />
          </div>
        </div>
        <div className="journey-columns">
          <section
            className={`journey-card ${journey.step === 1 ? "look-step" : ""}`}
          >
            <h1 ref={heading} tabIndex={-1}>
              {headings[journey.step]}
            </h1>
            <p className="journey-intro">
              {
                [
                  journey.inferredExperience
                    ? "Picked from the dates on your resume. Change it if it is wrong."
                    : "This helps put the most useful sections first.",
                  FREE_PDF.on && !covered
                    ? "The ATSHack look downloads as a free PDF. The others are $1. You can change it later."
                    : "Every look uses a single column. You can change it later.",
                  "Add the details you want to share on your resume.",
                  "Start with your most recent job. Add only the details you want to include.",
                  "Use your own words for each job.",
                  "Include a degree, course, or training you want employers to see.",
                  "Add tools, methods, and skills you want to highlight.",
                  "Give employers a short introduction in your own words.",
                  "Check the items below, then open the builder or download.",
                ][journey.step]
              }
            </p>
            {journey.step === 0 && journey.source !== "import" && (
              <p className="journey-upload-alt">
                Already have a resume?{" "}
                <a className="bx-link-btn import-start" href="#/import">
                  Upload my resume instead
                </a>
              </p>
            )}
            {journey.source === "import" &&
              journey.readFellBack &&
              journey.step <= 1 && (
                <p className="import-review">
                  Our reader did not answer in time, so we sorted your resume in
                  your browser instead. Check each section as you go.
                </p>
              )}
            {journey.source === "import" &&
              journey.step >= 2 &&
              journey.step <= 7 && (
                <p className="import-review">
                  Check this against your resume. We only moved your own words,
                  nothing is added.
                </p>
              )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (nextBlocked || nextStep === undefined) return;
                if (nextJob) {
                  setJourney((j) => ({ ...j, bulletIndex: j.bulletIndex + 1 }));
                } else {
                  void move(nextStep);
                }
              }}
            >
              {journey.step === 0 && (
                <div className="career-choices">
                  {careerStages.map((choice) => (
                    <button
                      type="button"
                      key={choice}
                      aria-pressed={journey.experience === choice}
                      onClick={() => {
                        setJourney((j) => ({
                          ...j,
                          experience: choice,
                          inferredExperience: false,
                        }));
                        change((draft) => applyCareerStage(draft, choice));
                      }}
                    >
                      {choice}
                      {journey.experience === choice && (
                        <span className="choice-tick" aria-hidden="true">
                          ✓
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
              {journey.step === 1 && (
                <LookPicker
                  data={data}
                  price={!covered}
                  onChange={(look, accent) => {
                    setJourney((j) => ({ ...j, lookChosen: true }));
                    change((d) => {
                      d.metadata.template = look;
                      d.metadata.design.colors.primary = accent;
                    });
                  }}
                />
              )}
              {journey.step === 2 && (
                <div className="fields">
                  <Field
                    label="Full name"
                    error={hasName ? undefined : "Add your name so employers know who this is"}
                  >
                    <input
                      data-basic="name"
                      autoComplete="name"
                      value={data.basics.name}
                      onChange={(e) =>
                        change((d) => {
                          d.basics.name = e.target.value;
                        })
                      }
                    />
                  </Field>
                  <Field label="Job title you want (optional)">
                    <input
                      value={data.basics.headline}
                      onChange={(e) =>
                        change((d) => {
                          d.basics.headline = e.target.value;
                        })
                      }
                    />
                  </Field>
                  <Field
                    label="Email"
                    errorId={contactErrorId}
                    error={hasContact ? undefined : "Add an email or phone so employers can reach you"}
                    hint={contactHint("email", data.basics.email)}
                  >
                    <input
                      data-basic="email"
                      inputMode="email"
                      autoComplete="email"
                      value={data.basics.email}
                      onChange={(e) =>
                        change((d) => {
                          d.basics.email = e.target.value;
                        })
                      }
                    />
                  </Field>
                  <Field label="Phone" hint={contactHint("phone", data.basics.phone)}>
                    <input
                      inputMode="tel"
                      autoComplete="tel"
                      aria-invalid={!hasContact || undefined}
                      aria-describedby={hasContact ? undefined : contactErrorId}
                      value={data.basics.phone}
                      onChange={(e) =>
                        change((d) => {
                          d.basics.phone = e.target.value;
                        })
                      }
                    />
                  </Field>
                  <Field label="City, state">
                    <input
                      autoComplete="address-level2"
                      value={data.basics.location}
                      onChange={(e) =>
                        change((d) => {
                          d.basics.location = e.target.value;
                        })
                      }
                    />
                  </Field>
                  <Field label="LinkedIn or website (optional)">
                    <input
                      inputMode="url"
                      value={data.basics.website.url}
                      onChange={(e) =>
                        change((d) => {
                          d.basics.website.url = e.target.value;
                        })
                      }
                    />
                  </Field>
                  {journey.source === "import" && (
                    <>
                      {data.basics.customFields.map((link, index) => (
                        <Field
                          key={link.id}
                          label={`Additional link ${index + 1}`}
                        >
                          <input
                            value={link.text}
                            onChange={(e) =>
                              change((d) => {
                                d.basics.customFields[index].text =
                                  e.target.value;
                                d.basics.customFields[index].link =
                                  e.target.value;
                              })
                            }
                          />
                        </Field>
                      ))}
                    </>
                  )}
                </div>
              )}
              {journey.step === 3 && (
                <>
                  {job ? (
                    <RepeatableEntry
                      noun="Job"
                      entries={jobs.map((j) => ({
                        id: j.id,
                        title: j.position,
                        empty: !hasResumeItemContent(j),
                      }))}
                      index={journey.jobIndex}
                      onSelect={(jobIndex) =>
                        setJourney((j) => ({ ...j, jobIndex }))
                      }
                      onRemove={() => {
                        change((d) => {
                          d.sections.experience.items.splice(
                            journey.jobIndex,
                            1,
                          );
                        });
                        setJourney((j) => {
                          const jobDateInputs = { ...j.jobDateInputs };
                          delete jobDateInputs[job.id];
                          return {
                            ...j,
                            jobDateInputs,
                            jobIndex: Math.max(0, j.jobIndex - 1),
                            bulletIndex: Math.max(
                              0,
                              Math.min(j.bulletIndex, jobs.length - 2),
                            ),
                          };
                        });
                      }}
                    >
                      <div className="fields">
                        {(
                          [
                            ["position", "Job title"],
                            ["company", "Company"],
                            ["location", "Job location"],
                          ] as const
                        ).map(([field, label]) => (
                          <Field
                            label={label}
                            key={field}
                            wide={field === "location"}
                          >
                            <input
                              value={job[field]}
                              onChange={(e) => jobField(field, e.target.value)}
                            />
                          </Field>
                        ))}
                        <DateField
                          label="Start date"
                          placeholder="Jan 2022"
                          value={jobStart}
                          onChange={(start) => setJobDates(job, start, jobEnd)}
                        />
                        <div className="end-date-field">
                          <DateField
                            label="End date"
                            placeholder="Present"
                            value={jobEnd}
                            allowPresent
                            onChange={(end) => setJobDates(job, jobStart, end)}
                          />
                          <label className="check">
                            <input
                              type="checkbox"
                              checked={jobIsCurrent}
                              onChange={(e) =>
                                setJobDates(
                                  job,
                                  jobStart,
                                  e.target.checked ? "Present" : "",
                                )
                              }
                            />
                            I work here now
                          </label>
                        </div>
                      </div>
                    </RepeatableEntry>
                  ) : (
                    <p>Add a job, or continue without work history.</p>
                  )}
                  <button type="button" className="add-entry" onClick={addJob}>
                    {jobs.length ? "Add another job" : "Add a job"}
                  </button>
                </>
              )}
              {journey.step === 4 &&
                (bulletJob ? (
                  <>
                    <h2>
                      {bulletJob.position || `Job ${journey.bulletIndex + 1}`}
                      {bulletJob.company ? ` at ${bulletJob.company}` : ""}
                    </h2>
                    <aside className="tip">
                      Fill every ___ with your details. Unfilled starters stay
                      out of downloads.
                    </aside>
                    <div
                      className="bullet-starters"
                      aria-label="Bullet starters"
                    >
                      {bulletStarters.map((starter) => (
                        <button
                          type="button"
                          key={starter}
                          onClick={() => {
                            const next = [
                              ...bulletLines.filter((line) => line.trim()),
                              starter,
                            ];
                            setBulletLines(next);
                            putBullets(next);
                          }}
                        >
                          {starter}
                        </button>
                      ))}
                    </div>
                    {bulletLines.map((line, i) => (
                      <div className="bullet-row" key={i}>
                        <Field label={`Bullet ${i + 1}`}>
                          <textarea
                            rows={3}
                            value={line}
                            enterKeyHint="next"
                            ref={(node) => {
                              // Enter made this row: the cursor goes where the words went
                              const go = bulletFocus.current;
                              if (!node || go?.row !== i) return;
                              bulletFocus.current = undefined;
                              node.focus();
                              node.setSelectionRange(go.at, go.at);
                            }}
                            onChange={(e) => {
                              const typed = splitBullet(
                                e.target.value,
                                e.target.selectionStart,
                              );
                              const next = [...bulletLines];
                              next.splice(i, 1, ...typed.lines);
                              if (typed.lines.length > 1)
                                bulletFocus.current = {
                                  row: i + typed.row,
                                  at: typed.at,
                                };
                              setBulletLines(next);
                              putBullets(next);
                            }}
                          />
                        </Field>
                        <button
                          type="button"
                          aria-label={`Remove bullet ${i + 1}`}
                          onClick={() => {
                            const next = bulletLines.filter((_, n) => n !== i);
                            setBulletLines(next);
                            putBullets(next);
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setBulletLines((lines) => [...lines, ""])}
                    >
                      Add a bullet
                    </button>
                    {journey.bulletIndex > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setJourney((j) => ({
                            ...j,
                            bulletIndex: j.bulletIndex - 1,
                          }))
                        }
                      >
                        Previous job
                      </button>
                    )}
                  </>
                ) : (
                  <p>You can add work history later in the editor.</p>
                ))}
              {journey.step === 5 && (
                <>
                  {school && (
                    <RepeatableEntry
                      noun="Education"
                      entries={education.map((e) => ({
                        id: e.id,
                        title: e.school,
                        empty: !hasResumeItemContent(e),
                      }))}
                      index={journey.educationIndex}
                      onSelect={(educationIndex) =>
                        setJourney((j) => ({ ...j, educationIndex }))
                      }
                      onRemove={() => {
                        change((d) => {
                          d.sections.education.items.splice(
                            journey.educationIndex,
                            1,
                          );
                        });
                        setJourney((j) => ({
                          ...j,
                          educationIndex: Math.max(0, j.educationIndex - 1),
                        }));
                      }}
                    >
                      <div className="fields">
                        {(
                          [
                            ["degree", "Degree or qualification"],
                            ["school", "School"],
                            ["area", "Field of study"],
                          ] as const
                        ).map(([field, label]) => (
                          <Field label={label} key={field}>
                            <input
                              value={school[field]}
                              onChange={(e) => eduField(field, e.target.value)}
                            />
                          </Field>
                        ))}
                        <DateField
                          label="Education dates"
                          placeholder="2016 - 2020"
                          value={school.period}
                          onChange={(value) => eduField("period", value)}
                        />
                      </div>
                      {journey.source === "import" && (
                        <Field label="Education details">
                          <textarea
                            rows={4}
                            value={htmlToText(school.description)}
                            onChange={(e) =>
                              eduField(
                                "description",
                                textToHtml(e.target.value),
                              )
                            }
                          />
                        </Field>
                      )}
                    </RepeatableEntry>
                  )}
                  <button
                    type="button"
                    className="add-entry"
                    onClick={addEducation}
                  >
                    Add education
                  </button>
                </>
              )}
              {skillSuggestions && (
                <>
                  <div className="skill-input-row">
                    <Field label="Add a skill">
                      <input
                        value={skill}
                        placeholder="Type a skill"
                        onChange={(e) => setSkill(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === ",") {
                            e.preventDefault();
                            addSkills();
                          }
                        }}
                        onBlur={() => addSkills()}
                      />
                    </Field>
                    <button type="button" onClick={() => addSkills()}>
                      Add
                    </button>
                  </div>
                  {[
                    {
                      id: "from-resume",
                      label: "From your resume",
                      values: skillSuggestions.fromResume,
                    },
                    {
                      id: "common-for-role",
                      label: "Common for this role - add only if true",
                      values: skillSuggestions.commonForRole,
                    },
                  ].filter(({ values }) => values.length > 0).map(({ id, label, values }) => (
                    <div
                      className={`skill-group ${id}`}
                      key={id}
                      role="group"
                      aria-labelledby={id}
                    >
                      <h2 id={id}>{label}</h2>
                      <div className="skill-suggestions">
                        {values.map((value) => (
                          <button
                            type="button"
                            key={value}
                            disabled={skills.some(
                              (skill) =>
                                skill.toLowerCase() === value.toLowerCase(),
                            )}
                            onClick={() => addSkills(value)}
                          >
                            {value}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="skill-chips">
                    {skills.map((s, i) => (
                      <button
                        type="button"
                        aria-label={`Remove skill ${s}`}
                        key={i}
                        onClick={() =>
                          change((d) => {
                            d.sections.skills.items[0].keywords.splice(i, 1);
                          })
                        }
                      >
                        {s}
                        <span aria-hidden="true"> ×</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {journey.step === 7 && (
                <>
                  <p className="tip">
                    Describe your focus, relevant experience, and the work you
                    want to do next.
                  </p>
                  <Field label="Professional summary">
                    <textarea
                      rows={6}
                      value={htmlToText(data.summary.content)}
                      onChange={(e) =>
                        change((d) => {
                          d.summary.content = textToHtml(e.target.value);
                        })
                      }
                    />
                  </Field>
                  {journey.source === "import" &&
                    data.customSections.length > 0 && (
                      <section className="import-other">
                        <h2>Anything else we found</h2>
                        <p>
                          Check these sections, edit them, or remove anything
                          you do not want to include.
                        </p>
                        {data.customSections.map((section) => (
                          <div className="import-other-card" key={section.id}>
                            <Field label="Section heading">
                              <input
                                value={section.title}
                                onChange={(e) =>
                                  change((d) => {
                                    d.customSections.find(
                                      (s) => s.id === section.id,
                                    )!.title = e.target.value;
                                  })
                                }
                              />
                            </Field>
                            {section.type === "summary" && (
                              <Field label={`${section.title || "Other"} text`}>
                                <textarea
                                  rows={5}
                                  value={section.items
                                    .map((item) => htmlToText(item.content))
                                    .join("\n")}
                                  onChange={(e) =>
                                    change((d) => {
                                      const target = d.customSections.find(
                                        (s) => s.id === section.id,
                                      )!;
                                      if (target.type === "summary")
                                        target.items[0].content = textToHtml(
                                          e.target.value,
                                        );
                                    })
                                  }
                                />
                              </Field>
                            )}
                            <button
                              type="button"
                              className="text-danger"
                              onClick={() =>
                                change((d) => {
                                  d.customSections = d.customSections.filter(
                                    (s) => s.id !== section.id,
                                  );
                                  d.metadata.layout.pages[0].main =
                                    d.metadata.layout.pages[0].main.filter(
                                      (s) => s !== section.id,
                                    );
                                })
                              }
                            >
                              Remove {section.title || "Other"} section
                            </button>
                          </div>
                        ))}
                      </section>
                    )}
                </>
              )}
              {journey.step === 8 && (
                <div className="finish-card">
                  <h2>Before you download</h2>
                  <ul className="review-checklist">
                    {reviewItems.map((item, i) => [
                      item.optional &&
                      !item.complete &&
                      !(
                        reviewItems[i - 1]?.optional &&
                        !reviewItems[i - 1]?.complete
                      ) ? (
                        <li key={`optional-${i}`} className="review-subhead">
                          Optional
                        </li>
                      ) : null,
                      <li
                        key={i}
                        data-complete={item.complete}
                        data-optional={item.optional ? "true" : undefined}
                      >
                        <StatusIcon
                          state={
                            item.complete
                              ? "done"
                              : item.optional
                                ? "optional"
                                : "todo"
                          }
                        />
                        <span>
                          <span className="sr-only">
                            {item.complete
                              ? "Complete: "
                              : item.optional
                                ? "Optional: "
                                : "Needs attention: "}
                          </span>
                          <span>{item.text}</span>
                        </span>
                        <button
                          type="button"
                          aria-label={`Edit: ${item.text}`}
                          onClick={() => {
                            if (item.job)
                              setJourney((j) => ({
                                ...j,
                                bulletIndex: jobs.findIndex(
                                  (job) => job.id === item.job,
                                ),
                              }));
                            void move(item.step);
                          }}
                        >
                          Edit
                        </button>
                      </li>,
                    ])}
                  </ul>
                  <button
                    type="button"
                    className="quiet open-builder-inline"
                    onClick={() => void openBuilder()}
                  >
                    Open full builder
                  </button>
                  <SignInNudge store={store} />
                  {afterFree}
                </div>
              )}
              <div className="journey-navigation">
                <button
                  type="button"
                  className="nav-back"
                  onClick={() =>
                    previousStep !== undefined
                      ? void move(previousStep)
                      : (location.hash = "")
                  }
                >
                  {journey.step === 0 ? "Back to start" : "Back"}
                </button>
                {careerBlocked && (
                  <p className="hint navigation-hint">
                    Choose your career stage or skip this step.
                  </p>
                )}
                {workDatesBlocked && job && !jobDatesInvalid(job) && (
                  <p className="hint navigation-hint">
                    Check the dates in your other job entries.
                  </p>
                )}
                {educationDatesBlocked &&
                  school &&
                  isValidJourneyDate(school.period) && (
                    <p className="hint navigation-hint">
                      Check the dates in your other education entries.
                    </p>
                  )}
                {canSkip && (
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => void move(nextStep)}
                  >
                    Skip this step
                  </button>
                )}
                {journey.step === 8 ? (
                  <div className="review-actions">
                    {downloadReason && (
                      <p
                        key={blockedPress}
                        id="review-download-reason"
                        className={`readiness-inline${blockedPress ? " is-pressed" : ""}`}
                        role={blockedPress ? "alert" : undefined}
                      >
                        {downloadReason}
                      </p>
                    )}
                    <DownloadButton
                      data={data}
                      readiness={readiness}
                      busy={freePdf === "busy"}
                      label={
                        !FREE_PDF.on || covered
                          ? undefined
                          : pdfIsFree(look)
                            ? "Download PDF, free"
                            : "Download, $1"
                      }
                      className={
                        readiness?.ready
                          ? "primary review-download"
                          : "review-download"
                      }
                      describedBy="review-download-reason"
                      onBlocked={downloadBlocked}
                      onOpen={async () => {
                        if (covered || !pdfIsFree(look))
                          return openDownload("PDF");
                        setFreePdf("busy");
                        setFreePdf(
                          (await downloadFile("PDF", true)) ? "done" : "failed",
                        );
                      }}
                    />
                    {pdfIsFree(look) && !covered && (
                      <DownloadButton
                        data={data}
                        readiness={readiness}
                        label="Word, $1"
                        className="review-word"
                        describedBy="review-download-reason"
                        onBlocked={downloadBlocked}
                        onOpen={() => openDownload("DOCX")}
                      />
                    )}
                    <button
                      type="button"
                      className="open-builder"
                      onClick={() => void openBuilder()}
                    >
                      Open full builder
                    </button>
                  </div>
                ) : (
                  <button
                    type="submit"
                    className="primary"
                    disabled={nextBlocked}
                  >
                    {nextJob ? "Next job" : "Next"}
                  </button>
                )}
              </div>
            </form>
            {error && (
              <p role="alert">
                {error}
                <button type="button" onClick={() => void save()}>
                  Retry save
                </button>
              </p>
            )}
          </section>
          <JourneyPreview
            data={data}
            lookStep={journey.step === 1}
            showSamples={
              journey.source !== "import" && journey.step !== 8 && !skill.trim()
            }
            onPageChoiceChange={
              journey.step > 0
                ? (choice) => change((draft) => {
                    draft.pageChoice = choice;
                  })
                : undefined
            }
            barNote={journey.step === 8 ? downloadReason : undefined}
            barLine={journey.step === 8 ? afterFree : undefined}
          />
        </div>
      </main>
    </div>
  );
}
