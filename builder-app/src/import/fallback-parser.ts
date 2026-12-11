import { emptyParsedResume, type ParsedResume } from "./types";

const headingKinds: Record<string, string> = {
  summary: "summary",
  profile: "summary",
  "professional summary": "summary",
  "professional profile": "summary",
  objective: "summary",
  experience: "experience",
  "work experience": "experience",
  "professional experience": "experience",
  "work history": "experience",
  employment: "experience",
  "employment history": "experience",
  education: "education",
  "education and training": "education",
  skills: "skills",
  "technical skills": "skills",
  competencies: "skills",
  "core competencies": "skills",
  certifications: "other",
  certification: "other",
  projects: "other",
  volunteer: "other",
  volunteering: "other",
  "volunteer experience": "other",
  awards: "other",
  languages: "other",
  interests: "other",
  references: "other",
  publications: "other",
};
const dateRange =
  /(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+)?(?:19|20)\d{2}(?:-\d{2})?\s*(?:to|[-–—])\s*(?:(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+)?(?:19|20)\d{2}(?:-\d{2})?|Present|Current|Now)/i;
const bullet = /^\s*(?:[-*•●▪◦‣–—]|\d+[.)])\s+/;
const splitHeader = (line: string) =>
  line
    .split(/\s+\|\s+|\s+at\s+|\s+[—–]\s+|,\s+|\t+| {2,}/)
    .map((s) => s.trim())
    .filter(Boolean);

/** Conservative placement only. Reconciliation preserves anything this parser cannot identify. */
export function parseResumeText(sourceText: string): ParsedResume {
  const result = emptyParsedResume();
  try {
    if (typeof sourceText !== "string") return result;
    const lines = sourceText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    result.name = lines.shift() || "";
    let section = "header";
    let other: ParsedResume["other"][number] | undefined;
    let pending: string[] = [];
    for (const line of lines) {
      const heading = line.replace(/:\s*$/, "").toLowerCase();
      const known = headingKinds[heading];
      if (
        known ||
        (line.length < 55 &&
          /^[\p{Lu}\s/&:-]+$/u.test(line) &&
          /\p{Lu}/u.test(line))
      ) {
        section = known || "other";
        pending = [];
        other = undefined;
        if (section === "other") {
          other = { heading: line, lines: [] };
          result.other.push(other);
        }
        continue;
      }
      if (section === "header") {
        const email = line.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0];
        const phone = line.match(
          /(?:\+\d{1,3}[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/,
        )?.[0];
        const links =
          line.match(
            /(?:https?:\/\/|www\.|linkedin\.com\/|github\.com\/)[^\s|]+/gi,
          ) || [];
        const city = line.match(/[\p{L} .'-]+,\s*[A-Z]{2}\b/u)?.[0]?.trim();
        if (email && !result.email) result.email = email;
        if (phone && !result.phone) result.phone = phone;
        if (city && !result.location) result.location = city;
        result.links.push(...links);
        if (!email && !phone && !links.length && !city && !result.headline)
          result.headline = line;
      } else if (section === "summary") {
        result.summary += (result.summary ? "\n" : "") + line;
      } else if (section === "skills") {
        result.skills.push(
          ...line
            .replace(bullet, "")
            .split(/[,|•●▪\t]+/)
            .map((s) => s.trim())
            .filter(Boolean),
        );
      } else if (section === "experience") {
        const dates = line.match(dateRange)?.[0];
        if (dates) {
          const header = line
            .replace(dates, "")
            .replace(/[|\s]+$/, "")
            .trim();
          const parts = splitHeader(header || pending.join(" | "));
          result.experience.push({
            title: parts[0] || "",
            company: parts[1] || "",
            location: parts[2] || "",
            dates,
            bullets: [],
          });
          pending = [];
        } else if (bullet.test(line) && result.experience.length)
          result.experience.at(-1)!.bullets.push(line.replace(bullet, ""));
        else {
          const job = result.experience.at(-1);
          if (job && !job.bullets.length && !job.company) {
            const parts = line
              .split(/\s+\|\s+|\t+| {2,}/)
              .map((s) => s.trim())
              .filter(Boolean);
            job.company = parts[0] || "";
            job.location = parts.slice(1).join("  ");
          } else if (
            job &&
            !job.bullets.length &&
            !job.location &&
            /^[\p{L} .'-]+,\s*[A-Z]{2}$/u.test(line)
          )
            job.location = line;
          else pending.push(line);
        }
      } else if (section === "education") {
        const dates =
          line.match(dateRange)?.[0] ||
          line.match(/\b(?:19|20)\d{2}\b/)?.[0] ||
          "";
        const content = line
          .replace(dates, "")
          .replace(/[|\s]+$/, "")
          .trim();
        if (
          /\b(bachelor|master|doctor|associate|diploma|certificate|B\.?S\.?|B\.?A\.?|M\.?S\.?|M\.?A\.?|MBA|PhD)\b/i.test(
            content,
          )
        ) {
          const parts = splitHeader(content);
          result.education.push({
            degree: parts[0] || "",
            school: parts[1] || pending.at(-1) || "",
            field: "",
            dates,
            details: [],
          });
          pending = [];
        } else if (result.education.length && bullet.test(line))
          result.education.at(-1)!.details.push(line.replace(bullet, ""));
        else {
          const school = result.education.at(-1);
          if (
            school &&
            !school.school &&
            /\b(college|university|school|institute)\b/i.test(line)
          )
            school.school = line;
          else if (school && !school.field) school.field = line;
          else if (school) school.details.push(line);
          else pending.push(line);
        }
      } else other?.lines.push(line);
    }
  } catch {
    /* Malformed input still returns a usable empty or partial parse. */
  }
  return result;
}
