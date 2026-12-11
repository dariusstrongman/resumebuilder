import {
  useEffect,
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
import { blankResume, createEntry, htmlToText, textToHtml } from "./model";
import type { JourneyState, ResumeStore, SavedResume } from "./store";
import { DownloadDialog } from "./download-dialog";
import { resumePdf } from "./pdf";
import { splitImportDates } from "./import/map";

export function AccountLink({
  store,
  menuItem = false,
}: {
  store: ResumeStore;
  menuItem?: boolean;
}) {
  const [, refresh] = useState(0);
  useEffect(() => store.subscribe?.(() => refresh((n) => n + 1)), [store]);
  return store.signedIn?.() ? (
    <a
      href="/account.html"
      role={menuItem ? "menuitem" : undefined}
      tabIndex={menuItem ? -1 : undefined}
    >
      Your account
    </a>
  ) : (
    <a
      href="/login.html?next=/builder/"
      role={menuItem ? "menuitem" : undefined}
      tabIndex={menuItem ? -1 : undefined}
    >
      Sign in to keep this resume
    </a>
  );
}
export function BrandHeader({ store }: { store: ResumeStore }) {
  const account = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 479px)");
    const update = () => {
      if (account.current) account.current.open = !media.matches;
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return (
    <header className="brand-bar">
      <a href="/" aria-label="ATSHack home">
        <img
          src="/assets/brand/logo-dark.svg"
          alt="ATSHack"
          width="152"
          height="30"
        />
      </a>
      <details className="account-menu" ref={account}>
        <summary>Menu</summary>
        <nav aria-label="Account">
          <a href="/account.html">My resumes</a>
          <AccountLink store={store} />
        </nav>
      </details>
    </header>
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
  "Your resume is ready to review",
];
const initialJourney: JourneyState = {
  step: 0,
  experience: "",
  jobIndex: 0,
  educationIndex: 0,
  bulletIndex: 0,
};
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {Children.map(children, (child) =>
        isValidElement(child)
          ? cloneElement(child as ReactElement<Record<string, unknown>>, {
              "aria-label": label,
            })
          : child,
      )}
    </label>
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
  const [journey, setJourney] = useState(initial.journey ?? initialJourney);
  const [skill, setSkill] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState(
    store.status?.() || "Saved on this device",
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const latest = useRef({ data, journey });
  latest.current = { data, journey };
  const save = async () => {
    const current = latest.current;
    try {
      await store.save(initial.id, {
        name: current.data.basics.name || "My resume",
        ...current,
      });
      setError("");
      setStatus(store.status?.() || "Saved on this device");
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
      store.subscribe?.(() =>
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
  const jobs = data.sections.experience.items;
  const education = data.sections.education.items;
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
    const unused = education.findIndex(
      (item) =>
        ![
          item.degree,
          item.school,
          item.area,
          item.period,
          htmlToText(item.description),
        ].some((value) => value.trim()),
    );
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
  const periodParts = (period = "") =>
    journey.source === "import"
      ? splitImportDates(period)
      : period.split(/\s[-–—]\s/);
  const currentPeriod = (period: string) =>
    /^(Present|Current|Now)$/i.test(periodParts(period)[1] || "");
  const skills = data.sections.skills.items[0]?.keywords ?? [];
  function addSkills() {
    const values = skill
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
      d.sections.skills.items[0].keywords = [
        ...new Set([...d.sections.skills.items[0].keywords, ...values]),
      ];
    });
    setSkill("");
  }
  const putBullets = (lines: string[]) =>
    change((d) => {
      d.sections.experience.items[journey.bulletIndex].description = textToHtml(
        lines.map((l) => "- " + l).join("\n"),
      );
    });
  // Keep empty bullet rows as editable local form state without inserting any suggested text.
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
    )
      addEducation();
  }, [journey.step]);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const required = journey.step === 0 && !journey.experience;
  return (
    <div className="journey-shell">
      <BrandHeader store={store} />
      {downloadOpen && (
        <DownloadDialog
          name={data.basics.name || "My resume"}
          format="PDF"
          onClose={() => setDownloadOpen(false)}
          onDownload={async () => {
            const blob = await resumePdf(data);
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `${data.basics.name || "My resume"}.pdf`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
        />
      )}
      <main
        className={`journey-main ${journey.step === 1 ? "journey-look-layout" : ""}`}
      >
        <div className="journey-progress">
          <div className="progress-meta">
            <span>Build my resume</span>
            <span>Step {journey.step + 1} of 9</span>
          </div>
          <div
            role="progressbar"
            aria-label="Resume progress"
            aria-valuemin={0}
            aria-valuemax={9}
            aria-valuenow={journey.step + 1}
            aria-valuetext={`Step ${journey.step + 1} of 9`}
          >
            <div style={{ width: `${((journey.step + 1) / 9) * 100}%` }} />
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
                  "This helps put the most useful sections first.",
                  "Every look uses a single column. You can change it later.",
                  "Add the details you want to share on your resume.",
                  "Start with your most recent job. Add only the details you want to include.",
                  "Use your own words for each job.",
                  "Include a degree, course, or training you want employers to see.",
                  "Add tools, methods, and skills you want to highlight.",
                  "Give employers a short introduction in your own words.",
                  "Check your details in the full editor, adjust your layout, and download when you are ready.",
                ][journey.step]
              }
            </p>
            {journey.source === "import" &&
              journey.step >= 2 &&
              journey.step <= 7 && (
                <p className="import-review">
                  Check this against your resume. We only moved your own words,
                  nothing is added.
                </p>
              )}
            {journey.source === "import" && journey.sortedOnDevice && (
              <p className="import-hint">Sorted on this device</p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!required) void move(Math.min(8, journey.step + 1));
              }}
            >
              {journey.step === 0 && (
                <div className="career-choices">
                  {[
                    "Student",
                    "Starting my career",
                    "Some experience",
                    "Experienced professional",
                    "Changing careers",
                  ].map((choice, i) => (
                    <button
                      type="button"
                      key={choice}
                      aria-pressed={journey.experience === choice}
                      onClick={() => {
                        setJourney((j) => ({ ...j, experience: choice }));
                        change((d) => {
                          const other = d.metadata.layout.pages[0].main.filter(
                            (k) => !["education", "experience"].includes(k),
                          );
                          const at = other.indexOf("summary") + 1;
                          other.splice(
                            at,
                            0,
                            ...(i < 2
                              ? ["education", "experience"]
                              : ["experience", "education"]),
                          );
                          d.metadata.layout.pages[0].main = other;
                        });
                      }}
                    >
                      {choice}
                    </button>
                  ))}
                </div>
              )}
              {journey.step === 1 && (
                <LookPicker
                  data={data}
                  onChange={(look, accent) =>
                    change((d) => {
                      d.metadata.template = look;
                      d.metadata.design.colors.primary = accent;
                    })
                  }
                />
              )}
              {journey.step === 2 && (
                <div className="fields">
                  <Field label="Full name">
                    <input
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
                  <Field label="Email">
                    <input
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
                  <Field label="Phone">
                    <input
                      inputMode="tel"
                      autoComplete="tel"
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
                  <div className="item-tabs">
                    {jobs.length > 1 &&
                      jobs.map((j, i) => (
                        <button
                          type="button"
                          aria-pressed={i === journey.jobIndex}
                          key={j.id}
                          onClick={() =>
                            setJourney((s) => ({ ...s, jobIndex: i }))
                          }
                        >
                          {j.position || `Job ${i + 1}`}
                        </button>
                      ))}
                  </div>
                  {job ? (
                    <>
                      <h2>
                        Job {journey.jobIndex + 1}
                        {job.position ? `: ${job.position}` : ""}
                      </h2>
                      <div className="fields">
                        {(
                          [
                            ["position", "Job title"],
                            ["company", "Company"],
                            ["location", "Job location"],
                          ] as const
                        ).map(([field, label]) => (
                          <Field label={label} key={field}>
                            <input
                              value={job[field]}
                              onChange={(e) => jobField(field, e.target.value)}
                            />
                          </Field>
                        ))}
                        <Field label="Start date">
                          <input
                            placeholder="Jan 2024"
                            value={periodParts(job.period)[0] || ""}
                            onChange={(e) =>
                              jobField(
                                "period",
                                `${e.target.value} - ${periodParts(job.period)[1] || ""}`,
                              )
                            }
                          />
                        </Field>
                        {!currentPeriod(job.period) && (
                          <Field label="End date">
                            <input
                              placeholder="Dec 2025"
                              disabled={currentPeriod(job.period)}
                              value={
                                currentPeriod(job.period)
                                  ? ""
                                  : periodParts(job.period)[1] || ""
                              }
                              onChange={(e) =>
                                jobField(
                                  "period",
                                  `${periodParts(job.period)[0] || ""} - ${e.target.value}`,
                                )
                              }
                            />
                          </Field>
                        )}
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={currentPeriod(job.period)}
                            onChange={(e) =>
                              jobField(
                                "period",
                                `${periodParts(job.period)[0] || ""} - ${e.target.checked ? "Present" : ""}`,
                              )
                            }
                          />
                          I work here now
                        </label>
                      </div>
                      <button
                        type="button"
                        className="remove-job"
                        onClick={() => {
                          change((d) => {
                            d.sections.experience.items.splice(
                              journey.jobIndex,
                              1,
                            );
                          });
                          setJourney((j) => ({
                            ...j,
                            jobIndex: Math.max(0, j.jobIndex - 1),
                          }));
                        }}
                      >
                        Remove this job
                      </button>
                    </>
                  ) : (
                    <p>Add a job, or continue without work history.</p>
                  )}
                  <button type="button" onClick={addJob}>
                    Add another job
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
                      Start with a verb, add a number if you have one. Example
                      shape: “Cut [process] time by [N]% by [what you did]”.
                    </aside>
                    {bulletLines.map((line, i) => (
                      <div className="bullet-row" key={i}>
                        <Field label={`Bullet ${i + 1}`}>
                          <textarea
                            rows={3}
                            value={line}
                            onChange={(e) => {
                              const next = [...bulletLines];
                              next[i] = e.target.value;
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
                  <div className="item-tabs">
                    {education.map((e, i) => (
                      <button
                        type="button"
                        key={e.id}
                        aria-pressed={journey.educationIndex === i}
                        onClick={() =>
                          setJourney((j) => ({ ...j, educationIndex: i }))
                        }
                      >
                        {e.school || `Education ${i + 1}`}
                      </button>
                    ))}
                  </div>
                  {school && (
                    <>
                      <h2>Education {journey.educationIndex + 1}</h2>
                      <div className="fields">
                        {(
                          [
                            ["degree", "Degree or qualification"],
                            ["school", "School"],
                            ["area", "Field of study"],
                            ["period", "Education dates"],
                          ] as const
                        ).map(([field, label]) => (
                          <Field label={label} key={field}>
                            <input
                              value={school[field]}
                              onChange={(e) => eduField(field, e.target.value)}
                            />
                          </Field>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="text-danger"
                        onClick={() => {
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
                        Remove this education
                      </button>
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
                    </>
                  )}
                  <button type="button" onClick={addEducation}>
                    Add education
                  </button>
                </>
              )}
              {journey.step === 6 && (
                <>
                  <Field label="Add a skill">
                    <input
                      value={skill}
                      placeholder="Type a skill, then press Enter"
                      onChange={(e) => setSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === ",") {
                          e.preventDefault();
                          addSkills();
                        }
                      }}
                      onBlur={addSkills}
                    />
                  </Field>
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
                  <p>
                    Your writing and template are saved. You can edit every
                    section in the builder.
                  </p>
                  <p>Free to build. $1 to download. No subscription.</p>
                </div>
              )}
              <div className="journey-navigation">
                <button
                  type="button"
                  onClick={() =>
                    journey.step > 0
                      ? void move(journey.step - 1)
                      : (location.hash = "")
                  }
                >
                  {journey.step === 0 ? "Back to start" : "Back"}
                </button>
                {required && (
                  <p className="hint navigation-hint">Choose one to continue</p>
                )}
                {journey.step > 0 && journey.step < 8 && (
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => void move(journey.step + 1)}
                  >
                    Skip this step
                  </button>
                )}
                {journey.step === 8 ? (
                  <>
                    <button type="button" onClick={() => setDownloadOpen(true)}>
                      Download - $1
                    </button>
                    <button
                      type="button"
                      className="primary"
                      onClick={async () => {
                        const completed = { ...journey, complete: true };
                        setJourney(completed);
                        latest.current = { data, journey: completed };
                        if (await save()) onFinish();
                      }}
                    >
                      Open full builder
                    </button>
                  </>
                ) : (
                  <button
                    type={
                      journey.step === 4 &&
                      journey.bulletIndex < jobs.length - 1
                        ? "button"
                        : "submit"
                    }
                    className="primary"
                    disabled={required}
                    onClick={
                      journey.step === 4 &&
                      journey.bulletIndex < jobs.length - 1
                        ? (event) => {
                            // React flips this button to type="submit" on the last job during this same click;
                            // without preventDefault the browser then submits the form and skips the last job's bullets.
                            event.preventDefault();
                            setJourney((j) => ({
                              ...j,
                              bulletIndex: j.bulletIndex + 1,
                            }));
                          }
                        : undefined
                    }
                  >
                    {journey.step === 3
                      ? jobs.length
                        ? "I'm done with jobs"
                        : "I have no work history yet"
                      : journey.step === 4 &&
                          journey.bulletIndex < jobs.length - 1
                        ? "Next job"
                        : "Next"}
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
            <p className="journey-save" role="status">
              {status}
            </p>
          </section>
          <JourneyPreview
            data={data}
            lookStep={journey.step === 1}
            imported={journey.source === "import"}
          />
        </div>
      </main>
    </div>
  );
}
