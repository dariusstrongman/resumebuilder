import { normalizeTypedDates } from "./edit-dates";
import { AccentPicker } from "./accent-picker";
import {
  Children,
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import type {
  CustomSectionItem,
  CustomSectionType,
  ExperienceItem,
  ResumeData,
} from "@reactive-resume/schema/resume/data";
import { sectionDefaults } from "@reactive-resume/schema/resume/default";
import { sectionTitles } from "@reactive-resume/schema/resume/policy";
import { LookPicker } from "./look-picker";
import {
  addSection,
  createEntry,
  customTypes,
  entriesOf,
  entryTitle,
  getSection,
  htmlToText,
  id,
  removeSection,
  sectionOrder,
  sectionType,
  standardSections,
  textToHtml,
  titleOf,
  type Entry,
  type EntryRecord,
} from "./model";
import { SortList, SortRow } from "./dnd";
import type { BlockTarget } from "./block-target";
import { contactHint } from "./readiness";

export type Update = (
  change: (draft: ResumeData) => void,
  boundary?: boolean,
) => void;
function Field({
  label,
  children,
  wide = false,
  hint,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
  hint?: string;
}) {
  return (
    <label className={`field${wide ? " wide" : ""}`}>
      <span>{label}</span>
      {Children.map(children, (child) =>
        isValidElement(child) &&
        ["input", "textarea", "select"].includes(String(child.type))
          ? cloneElement(child as ReactElement<Record<string, unknown>>, {
              "aria-label": label,
            })
          : child,
      )}
      {hint && (
        <span className="journey-field-hint" role="status">
          {hint}
        </span>
      )}
    </label>
  );
}
function outlineCount(data: ResumeData, sectionId: string) {
  const items = entriesOf(data, sectionId);
  const kind = sectionType(data, sectionId);
  const count =
    kind === "skills"
      ? items.reduce(
          (n, item) =>
            n +
            ((item as unknown as { keywords: string[] }).keywords.length || 1),
          0,
        )
      : items.length;
  const noun =
    kind === "experience"
      ? "job"
      : kind === "education"
        ? "school"
        : kind === "skills"
          ? "skill"
          : "item";
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
const editableField =
  "input:not([type=hidden]):enabled, textarea:enabled, select:enabled";

export function WritePanel({
  data,
  update,
  journeyHref,
  target,
  onActiveChange,
  onReveal,
}: {
  data: ResumeData;
  update: Update;
  journeyHref?: string;
  target: (BlockTarget & { nonce: number }) | null;
  onActiveChange: (block: BlockTarget | null) => void;
  onReveal?: (block: BlockTarget) => void;
}) {
  const [selected, setSelected] = useState<BlockTarget>({
    sectionId: "basics",
  });
  const [seenNonce, setSeenNonce] = useState(0);
  if (target && target.nonce !== seenNonce) {
    setSeenNonce(target.nonce);
    setSelected({ sectionId: target.sectionId, itemId: target.itemId });
  }
  const [adding, setAdding] = useState(false);
  const [newType, setNewType] = useState("custom");
  const [customTitle, setCustomTitle] = useState("");
  const order = sectionOrder(data);
  const selection = order.includes(selected.sectionId)
    ? selected.sectionId
    : "basics";
  const sectionEditor = useRef<HTMLDivElement>(null);
  const clearFocus = useRef<ReturnType<typeof setTimeout>>(undefined);
  const clearInactiveBlock = useCallback(() => {
    const focused = document.activeElement;
    if (
      !sectionEditor.current?.contains(focused) ||
      !focused?.matches(editableField)
    )
      onActiveChange(null);
  }, [onActiveChange]);
  // Switching sections or items can remove the focused field without a blur event.
  useEffect(clearInactiveBlock, [selection, selected.itemId, clearInactiveBlock]);
  useEffect(() => () => clearTimeout(clearFocus.current), []);
  useEffect(() => {
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      const editor = sectionEditor.current;
      const block = target.itemId
        ? editor?.querySelector<HTMLElement>(".entry-fields")
        : editor;
      if (!block || !block.getClientRects().length) return;
      // A whole-section click (Summary) should land in the writing box, not the heading field above it.
      const field = target.itemId
        ? block.querySelector<HTMLElement>(editableField)
        : (((target.field &&
            block.querySelector<HTMLElement>(
              `[data-basic="${target.field}"]`,
            )) ||
            block.querySelector<HTMLElement>("textarea:enabled")) ??
          block.querySelector<HTMLElement>(editableField));
      const panel = block.closest(".panel-scroll");
      // A tall block can already span the panel while its first field is offscreen.
      const scrollTarget =
        field &&
        (target.field || (panel && block.offsetHeight > panel.clientHeight))
          ? field
          : block;
      scrollTarget.scrollIntoView({
        block: target.field ? "center" : "nearest",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
      field?.focus({ preventScroll: true });
      if (target.field && field) {
        // Marked as the missing one until something is typed in it.
        field.setAttribute("aria-invalid", "true");
        field.addEventListener(
          "input",
          () => field.removeAttribute("aria-invalid"),
          { once: true },
        );
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  const chooseSection = (sectionId: string) => {
    setSelected((previous) =>
      previous.sectionId === sectionId ? previous : { sectionId },
    );
    onReveal?.({ sectionId });
  };
  const activateField = (element: EventTarget) => {
    if (!(element instanceof HTMLElement) || !element.matches(editableField))
      return;
    clearTimeout(clearFocus.current);
    const itemId = element.closest(".entry-fields")
      ? selected.itemId
      : undefined;
    onActiveChange({ sectionId: selection, itemId });
  };
  const sectionFlash = target?.sectionId === selection;
  const move = (list: unknown[], from: number, to: number) => {
    if (from >= 0 && to >= 0) list.splice(to, 0, list.splice(from, 1)[0]);
  };
  return (
    <>
      <h1>Write your resume</h1>
      <p className="muted write-intro">
        <span>Your changes save as you write.</span>
        {journeyHref && (
          <a className="journey-resume-link" href={journeyHref}>
            Walk me through it step by step
          </a>
        )}
      </p>
      <div className="outline">
        <button
          type="button"
          className={`outline-basics${selection === "basics" ? " selected" : ""}${target?.sectionId === "basics" ? " block-flash" : ""}`}
          onClick={() => chooseSection("basics")}
        >
          Basics <span>Name and contact details</span>
        </button>
        <SortList
          items={order}
          label="Resume sections"
          onMove={(from, to) =>
            update((draft) => move(sectionOrder(draft), from, to), true)
          }
        >
          {order.map((sectionId) => (
            <SortRow
              key={sectionId}
              id={sectionId}
              label={`${titleOf(data, sectionId)} section`}
            >
              <button
                type="button"
                className={`section-link${selection === sectionId ? " selected" : ""}${target?.sectionId === sectionId ? " block-flash" : ""}`}
                onClick={() => chooseSection(sectionId)}
              >
                {titleOf(data, sectionId)}
                <span>
                  {sectionId === "summary"
                    ? "Profile and goals"
                    : outlineCount(data, sectionId)}
                </span>
              </button>
            </SortRow>
          ))}
        </SortList>
        <button
          className="add-button"
          type="button"
          onClick={() => setAdding((a) => !a)}
        >
          + Add section
        </button>
      </div>
      {adding && (
        <form
          className="add-section"
          onSubmit={(e) => {
            e.preventDefault();
            let added = "";
            update((draft) => {
              added = addSection(draft, newType, customTitle);
            }, true);
            chooseSection(added);
            setAdding(false);
            setCustomTitle("");
          }}
        >
          <Field label="Section type">
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
            >
              <option value="custom">Custom section</option>
              {standardSections
                .filter((s) => !order.includes(s))
                .map((type) => (
                  <option key={type} value={type}>
                    {sectionTitles[type]}
                  </option>
                ))}
            </select>
          </Field>
          {newType === "custom" && (
            <Field label="Custom section title">
              <input
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                autoFocus
                required
              />
            </Field>
          )}
          <div className="actions">
            <button type="submit">Create section</button>
            <button type="button" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      <div
        ref={sectionEditor}
        className={`section-editor${sectionFlash && !target?.itemId ? " block-flash" : ""}`}
        data-testid="section-editor"
        onFocusCapture={(event) => activateField(event.target)}
        onChangeCapture={(event) => activateField(event.target)}
        onBlurCapture={() => {
          clearTimeout(clearFocus.current);
          clearFocus.current = setTimeout(clearInactiveBlock, 0);
        }}
      >
        {selection === "basics" ? (
          <Basics data={data} update={update} />
        ) : (
          <SectionEditor
            key={selection}
            sectionId={selection}
            data={data}
            update={update}
            openItemId={selected.itemId}
            onOpenItem={(itemId) => {
              const block = { sectionId: selection, itemId };
              setSelected(block);
              onReveal?.(block);
            }}
            flashItemId={sectionFlash ? target?.itemId : undefined}
            onRemove={() => {
              update((draft) => removeSection(draft, selection), true);
              setSelected({ sectionId: "basics" });
            }}
          />
        )}
      </div>
    </>
  );
}
function Basics({ data, update }: { data: ResumeData; update: Update }) {
  return (
    <>
      <h2>Basics</h2>
      <div className="fields">
        {(
          [
            ["name", "Full name"],
            ["headline", "Job title you want"],
            ["email", "Email"],
            ["phone", "Phone"],
            ["location", "Location"],
          ] as const
        ).map(([field, label]) => (
          <Field
            key={field}
            label={label}
            wide={field === "name" || field === "headline"}
            hint={
              field === "email" || field === "phone"
                ? contactHint(field, data.basics[field])
                : undefined
            }
          >
            <input
              data-basic={field}
              autoComplete={field === "name" ? "name" : "off"}
              value={data.basics[field]}
              onChange={(e) =>
                update((draft) => {
                  draft.basics[field] = e.target.value;
                })
              }
            />
          </Field>
        ))}
        <Field label="Website URL">
          <input
            value={data.basics.website.url}
            onChange={(e) =>
              update((draft) => {
                draft.basics.website.url = e.target.value;
              })
            }
          />
        </Field>
        <Field label="Website label">
          <input
            value={data.basics.website.label}
            onChange={(e) =>
              update((draft) => {
                draft.basics.website.label = e.target.value;
              })
            }
          />
        </Field>
      </div>
      <h3>Additional contact details</h3>
      {data.basics.customFields.map((field, i) => (
        <div className="contact-extra" key={field.id}>
          <Field label={`Contact detail ${i + 1}`}>
            <input
              value={field.text}
              onChange={(e) =>
                update((draft) => {
                  draft.basics.customFields[i].text = e.target.value;
                })
              }
            />
          </Field>
          <Field label={`Contact link ${i + 1}`}>
            <input
              value={field.link}
              onChange={(e) =>
                update((draft) => {
                  draft.basics.customFields[i].link = e.target.value;
                })
              }
            />
          </Field>
          <button
            type="button"
            aria-label={`Remove contact detail ${i + 1}`}
            onClick={() =>
              update((draft) => {
                draft.basics.customFields.splice(i, 1);
              }, true)
            }
          >
            Remove
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          update((draft) => {
            draft.basics.customFields.push({
              id: id(),
              icon: "",
              text: "",
              link: "",
            });
          }, true)
        }
      >
        + Add contact detail
      </button>
    </>
  );
}
function RichField({
  label,
  html,
  onChange,
}: {
  label: string;
  html: string;
  onChange: (value: string) => void;
}) {
  // Keep an editing buffer so line breaks and an unfinished bullet survive normalization as the user types.
  const [value, setValue] = useState(() => htmlToText(html));
  const [last, setLast] = useState(html);
  if (last !== html) {
    setLast(html);
    if (textToHtml(value) !== html) setValue(htmlToText(html));
  }
  return (
    <Field label={label} wide>
      <textarea
        rows={6}
        value={value}
        placeholder="Write paragraphs. Start a line with - for a bullet."
        onChange={(e) => {
          setValue(e.target.value);
          const next = textToHtml(e.target.value);
          setLast(next);
          onChange(next);
        }}
      />
      <span className="hint">Start each bullet with a hyphen and a space.</span>
    </Field>
  );
}
function SectionEditor({
  sectionId,
  data,
  update,
  onRemove,
  openItemId,
  onOpenItem,
  flashItemId,
}: {
  sectionId: string;
  data: ResumeData;
  update: Update;
  onRemove: () => void;
  openItemId?: string;
  onOpenItem: (itemId: string) => void;
  flashItemId?: string;
}) {
  const section = getSection(data, sectionId);
  const type = sectionType(data, sectionId);
  const title = titleOf(data, sectionId);
  const entries = entriesOf(data, sectionId);
  const selected = entries.find((e) => e.id === openItemId);
  const writeEntry = (field: string, value: unknown) =>
    update((draft) => {
      const item = entriesOf(draft, sectionId).find((e) => e.id === openItemId);
      if (item) (item as EntryRecord)[field] = value;
    });
  return (
    <>
      <div className="section-title">
        <h2>{title}</h2>
        <button
          type="button"
          className="text-danger"
          aria-label={`Remove ${title} section`}
          onClick={onRemove}
        >
          Remove section
        </button>
      </div>
      <div className="fields">
        <Field label="Section heading" wide>
          <input
            value={section.title}
            placeholder={sectionTitles[type]}
            onChange={(e) =>
              update((draft) => {
                getSection(draft, sectionId).title = e.target.value;
              })
            }
          />
        </Field>
        {"type" in section && (
          <Field label="Custom section format" wide>
            <select
              value={type}
              onChange={(e) => {
                const next = e.target.value as CustomSectionType;
                if (entries.length) return;
                update((draft) => {
                  const s = getSection(draft, sectionId);
                  if ("type" in s) {
                    s.type = next;
                    s.items = [];
                  }
                }, true);
              }}
              disabled={entries.length > 0}
            >
              {customTypes.map((t) => (
                <option key={t} value={t}>
                  {sectionTitles[t]}
                </option>
              ))}
            </select>
            <span className="hint">Choose the format before adding items.</span>
          </Field>
        )}
        <label className="check">
          <input
            type="checkbox"
            checked={section.hidden}
            onChange={(e) =>
              update((draft) => {
                getSection(draft, sectionId).hidden = e.target.checked;
              }, true)
            }
          />
          Hide from resume
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={section.showHeading ?? true}
            onChange={(e) =>
              update((draft) => {
                getSection(draft, sectionId).showHeading = e.target.checked;
              }, true)
            }
          />
          Show heading
        </label>
      </div>
      {sectionId === "summary" ? (
        <RichField
          label="Summary"
          html={data.summary.content}
          onChange={(value) =>
            update((draft) => {
              draft.summary.content = value;
            })
          }
        />
      ) : (
        <>
          <SortList
            items={entries.map((e) => e.id)}
            label={`${title} items`}
            onMove={(from, to) =>
              update((draft) => {
                const items = entriesOf(draft, sectionId);
                items.splice(to, 0, items.splice(from, 1)[0]);
              }, true)
            }
          >
            {entries.map((entry, i) => (
              <SortRow
                key={entry.id}
                id={entry.id}
                label={`${entryTitle(entry)} item ${i + 1}`}
              >
                <button
                  className={`entry-link${entry.id === openItemId ? " selected" : ""}`}
                  type="button"
                  onClick={() => onOpenItem(entry.id)}
                >
                  {entryTitle(entry)}
                  {entry.hidden && <span>Hidden</span>}
                </button>
                <button
                  type="button"
                  className="delete-item"
                  aria-label={`Remove item ${i + 1}`}
                  onClick={() =>
                    update((draft) => {
                      const s = getSection(draft, sectionId);
                      if ("items" in s)
                        s.items = s.items.filter(
                          (e) => e.id !== entry.id,
                        ) as typeof s.items;
                    }, true)
                  }
                >
                  Remove
                </button>
              </SortRow>
            ))}
          </SortList>
          <button
            type="button"
            className="add-button"
            onClick={() => {
              const entry = createEntry(type);
              update((draft) => {
                entriesOf(draft, sectionId).push(entry);
              }, true);
              onOpenItem(entry.id);
            }}
          >
            + Add item
          </button>
          {selected && (
            <div
              className={`entry-fields${selected.id === flashItemId ? " block-flash" : ""}`}
              key={selected.id}
            >
              <h3>Edit item</h3>
              <EntryFields type={type} entry={selected} set={writeEntry} />
            </div>
          )}
          {!entries.length && (
            <p className="muted">Add an item to start this section.</p>
          )}
        </>
      )}
    </>
  );
}
const textFields: Record<string, Array<[string, string]>> = {
  experience: [
    ["company", "Company"],
    ["position", "Job title"],
    ["location", "Location"],
    ["period", "Dates"],
  ],
  education: [
    ["school", "School"],
    ["degree", "Degree"],
    ["area", "Area of study"],
    ["grade", "Grade"],
    ["location", "Location"],
    ["period", "Dates"],
  ],
  projects: [
    ["name", "Project name"],
    ["period", "Dates"],
  ],
  skills: [
    ["name", "Skill or group name"],
    ["proficiency", "Level (optional)"],
  ],
  languages: [
    ["language", "Language"],
    ["fluency", "Fluency"],
  ],
  interests: [["name", "Interest"]],
  awards: [
    ["title", "Award"],
    ["awarder", "Awarder"],
    ["date", "Date"],
  ],
  certifications: [
    ["title", "Certification"],
    ["issuer", "Issuer"],
    ["date", "Date"],
  ],
  publications: [
    ["title", "Title"],
    ["publisher", "Publisher"],
    ["date", "Date"],
  ],
  volunteer: [
    ["organization", "Organization"],
    ["location", "Location"],
    ["period", "Dates"],
  ],
  references: [
    ["name", "Name"],
    ["position", "Job title"],
    ["phone", "Phone"],
  ],
  profiles: [
    ["network", "Network"],
    ["username", "Username"],
  ],
  summary: [],
};
function EntryFields({
  type,
  entry,
  set,
}: {
  type: CustomSectionType;
  entry: Entry;
  set: (field: string, value: unknown) => void;
}) {
  const e = entry as EntryRecord;
  return (
    <div className="fields">
      {(textFields[type] ?? []).map(([field, label]) => (
        <Field key={field} label={label}>
          <input
            onBlur={(event) => {
              if (field === "period" || field === "date")
                set(field, normalizeTypedDates(event.target.value));
            }}
            value={String(e[field] ?? "")}
            placeholder={
              field === "period"
                ? type === "education"
                  ? "2016 - 2020"
                  : "Jan 2022 - Present"
                : field === "date"
                  ? "Jan 2022"
                  : undefined
            }
            onChange={(event) => {
              set(field, event.target.value);
              // Legacy date text remains editable; parser upgrades it into upstream's structured dates at render/save.
              if ((field === "period" || field === "date") && "dates" in e)
                set("dates", undefined);
            }}
          />
        </Field>
      ))}
      {"keywords" in e && (
        <Field label={type === "skills" ? "More skills in this group" : "Keywords"} wide>
          <input
            value={(e.keywords as string[]).join(", ")}
            onChange={(event) =>
              set(
                "keywords",
                event.target.value.split(",").map((s) => s.trim()),
              )
            }
          />
          <span className="hint">Separate keywords with commas.</span>
        </Field>
      )}
      {"website" in e && (
        <>
          <Field label="Link URL">
            <input
              value={(e.website as { url: string }).url}
              onChange={(event) =>
                set("website", {
                  ...(e.website as object),
                  url: event.target.value,
                })
              }
            />
          </Field>
          <Field label="Link label">
            <input
              value={(e.website as { label: string }).label}
              onChange={(event) =>
                set("website", {
                  ...(e.website as object),
                  label: event.target.value,
                })
              }
            />
          </Field>
        </>
      )}
      {"description" in e && (
        <RichField
          label="Description and bullets"
          html={String(e.description ?? "")}
          onChange={(value) => set("description", value)}
        />
      )}
      {"content" in e && (
        <RichField
          label="Content"
          html={String(e.content ?? "")}
          onChange={(value) => set("content", value)}
        />
      )}
      {type === "experience" && "roles" in entry && (
        <Roles entry={entry as ExperienceItem} set={set} />
      )}
      <label className="check wide">
        <input
          type="checkbox"
          checked={entry.hidden}
          onChange={(event) => set("hidden", event.target.checked)}
        />
        Hide item from resume
      </label>
    </div>
  );
}
function Roles({
  entry,
  set,
}: {
  entry: Extract<CustomSectionItem, { company: string }>;
  set: (field: string, value: unknown) => void;
}) {
  const roles = entry.roles;
  const put = (index: number, field: string, value: string) => {
    const next = structuredClone(roles);
    (next[index] as unknown as EntryRecord)[field] = value;
    if (field === "period")
      (next[index] as unknown as EntryRecord).dates = undefined;
    set("roles", next);
  };
  return (
    <div className="wide roles">
      <h3>Roles at this company</h3>
      {roles.map((role, i) => (
        <div className="role" key={role.id}>
          <Field label={`Role ${i + 1} title`}>
            <input
              value={role.position}
              onChange={(event) => put(i, "position", event.target.value)}
            />
          </Field>
          <Field label={`Role ${i + 1} dates`}>
            <input
              onBlur={(event) =>
                put(i, "period", normalizeTypedDates(event.target.value))
              }
              value={role.period}
              placeholder="Jan 2022 - Present"
              onChange={(event) => put(i, "period", event.target.value)}
            />
          </Field>
          <RichField
            label={`Role ${i + 1} bullets`}
            html={role.description}
            onChange={(value) => put(i, "description", value)}
          />
          <button
            type="button"
            onClick={() =>
              set(
                "roles",
                roles.filter((_, index) => index !== i),
              )
            }
          >
            Remove role {i + 1}
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => {
          const next = [
            ...roles,
            {
              id: id(),
              hidden: false,
              position: "",
              period: "",
              description: "",
              dates: undefined,
            },
          ];
          set("roles", next);
        }}
      >
        + Add role
      </button>
    </div>
  );
}
export function DesignPanel({
  data,
  update,
  price,
}: {
  data: ResumeData;
  /** Whether the looks name their price: not on a resume that is already paid for. */
  price: boolean;
  update: Update;
}) {
  const page = data.metadata.page;
  const body = data.metadata.typography.body;
  return (
    <>
      <h1>Design</h1>
      <h2>Template</h2>
      <div className="design-look-picker">
        <LookPicker
          compact
          price={price}
          data={data}
          onChange={(look, accent) =>
            update((draft) => {
              draft.metadata.template = look;
              draft.metadata.design.colors.primary = accent;
            }, true)
          }
        />
      </div>
      {data.metadata.template !== "atshack" && (
        <AccentPicker
          value={data.metadata.design.colors.primary}
          onChange={(hex) =>
            update((d) => {
              d.metadata.design.colors.primary = hex;
            }, true)
          }
        />
      )}
      <div className="fields">
        <Field label="Page size" wide>
          <select
            value={page.format}
            onChange={(e) =>
              update((draft) => {
                draft.metadata.page.format = e.target.value as "a4" | "letter";
              }, true)
            }
          >
            <option value="a4">A4</option>
            <option value="letter">Letter</option>
          </select>
        </Field>
        {data.metadata.template !== "atshack" && (
          <>
            <Field label="Body size (pt)">
              <input
                type="number"
                min="9.5"
                max="16"
                step="0.5"
                value={body.fontSize}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (n >= 9.5 && n <= 16)
                    update((draft) => {
                      draft.metadata.typography.body.fontSize = n;
                    });
                }}
              />
            </Field>
            <Field label="Line spacing">
              <input
                type="number"
                min="1"
                max="2"
                step="0.05"
                value={body.lineHeight}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (n >= 1 && n <= 2)
                    update((draft) => {
                      draft.metadata.typography.body.lineHeight = n;
                    });
                }}
              />
            </Field>
            {(
              [
                ["gapY", "Section spacing (pt)", 2, 40],
                ["gapX", "Detail spacing (pt)", 2, 12],
              ] as const
            ).map(([field, label, min, max]) => (
              <Field key={field} label={label}>
                <input
                  type="number"
                  min={min}
                  max={max}
                  step="1"
                  value={page[field]}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (n >= min && n <= max)
                      update((draft) => {
                        draft.metadata.page[field] = n;
                      });
                  }}
                />
              </Field>
            ))}
          </>
        )}
      </div>
      <p className="muted">
        Every look uses selectable text and a single column. Clear titles and
        headings keep the page easy to scan.
      </p>
    </>
  );
}
