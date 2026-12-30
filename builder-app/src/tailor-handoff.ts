import { areaBeside } from "./education-line";
import { htmlToText, sectionOrder, titleOf, type Entry } from "./model";
import type { ResumeData, RoleItem } from "./vendor/schema/resume/data";

function join(parts: (string | undefined)[], separator: string) {
  return parts
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(separator);
}

function richText(html: string) {
  return htmlToText(html)
    .replace(/^[\t ]*-[\t ]*$/gm, "")
    .trim();
}

function entryText(entry: Entry) {
  const fields = entry as Partial<Record<string, string>>;
  const title = join(
    [
      fields.position,
      fields.degree,
      areaBeside(fields.degree, fields.area),
      fields.name,
      fields.title,
      fields.language,
      fields.network,
    ],
    " · ",
  );
  const details = join(
    [
      fields.company,
      fields.school,
      fields.organization,
      fields.awarder,
      fields.issuer,
      fields.publisher,
      fields.location,
      fields.period,
      fields.date,
      fields.grade,
      fields.proficiency,
      fields.fluency,
      fields.username,
      fields.phone,
    ],
    " · ",
  );
  const roles =
    "roles" in entry
      ? entry.roles.map((role: RoleItem) =>
          join(
            [
              join([role.position, role.period], " · "),
              richText(role.description),
            ],
            "\n",
          ),
        )
      : [];
  return join(
    [
      join([title, details], " · "),
      "keywords" in entry ? join(entry.keywords, ", ") : "",
      "website" in entry ? entry.website.url || entry.website.label : "",
      "description" in entry ? richText(entry.description) : "",
      "content" in entry ? richText(entry.content) : "",
      ...roles,
    ],
    "\n",
  );
}

export function resumeToPlainText(data: ResumeData): string {
  const { basics, summary } = data;
  const contact = join(
    [
      basics.email,
      basics.phone,
      basics.location,
      basics.website.url || basics.website.label,
      ...basics.customFields.map(({ text, link }) => text || link),
    ],
    " · ",
  );
  const blocks = [join([basics.name, contact, basics.headline], "\n")];
  const summaryText = summary.hidden ? "" : richText(summary.content);
  if (summaryText) {
    blocks.push(
      join(
        [
          summary.showHeading === false ? "" : titleOf(data, "summary"),
          summaryText,
        ],
        "\n",
      ),
    );
  }

  for (const id of sectionOrder(data)) {
    if (id === "summary") continue;
    const section = Object.hasOwn(data.sections, id)
      ? data.sections[id as keyof ResumeData["sections"]]
      : data.customSections.find((custom) => custom.id === id);
    if (!section || section.hidden) continue;
    const entries = section.items
      .filter((entry) => !entry.hidden)
      .map(entryText)
      .filter(Boolean);
    if (!entries.length) continue;
    blocks.push(
      join(
        [section.showHeading === false ? "" : titleOf(data, id), ...entries],
        "\n",
      ),
    );
  }
  return join(blocks, "\n\n");
}

type TailorHandoff = {
  source: "builder";
  mode: "tailor";
  resumeText: string;
  at: number;
};

const DB = "atshack-handoff";
const STORE = "h";

function putHandoff(value: TailorHandoff): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const transaction = db.transaction(STORE, "readwrite");
        transaction.oncomplete = () => {
          db.close();
          resolve();
        };
        transaction.onabort = () => {
          db.close();
          reject(transaction.error);
        };
        transaction.objectStore(STORE).put(value, "latest");
      } catch (error) {
        db.close();
        reject(error);
      }
    };
  });
}

export async function sendToTailor(data: ResumeData): Promise<void> {
  const value: TailorHandoff = {
    source: "builder",
    mode: "tailor",
    resumeText: resumeToPlainText(data),
    at: Date.now(),
  };
  try {
    await putHandoff(value);
  } catch {
    sessionStorage.setItem(DB, JSON.stringify(value));
  }
  location.assign("/tailor/");
}
