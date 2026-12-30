import { areaBeside } from "./education-line.ts";

/** Convert the builder document to the dashboard editor's plain-text interchange format. */
export function resumeToEditorText(data) {
  const decode = (text) =>
    String(text ?? "").replace(
      /&(?:amp|lt|gt|quot|#39|nbsp);/g,
      (s) =>
        ({
          "&amp;": "&",
          "&lt;": "<",
          "&gt;": ">",
          "&quot;": '"',
          "&#39;": "'",
          "&nbsp;": " ",
        })[s],
    );
  const plain = (html) =>
    decode(
      String(html ?? "")
        .replace(/<\/(?:p|li|div)>|<br\s*\/?\s*>/gi, "\n")
        .replace(/<li\b[^>]*>/gi, "* ")
        .replace(/<[^>]*>/g, ""),
    ).trim();
  const dates = (period) => String(period || "").replace(/\s[–—]\s/g, " - ");
  const b = data.basics;
  const out = [
    b.name || "",
    [
      b.email,
      b.phone,
      b.location,
      b.website?.url,
      ...(b.customFields ?? []).map((f) => f.text || f.value || ""),
    ]
      .filter(Boolean)
      .join(" | "),
    "",
  ];
  const headings = {
    summary: "PROFESSIONAL SUMMARY",
    experience: "PROFESSIONAL EXPERIENCE",
    education: "EDUCATION",
    skills: "SKILLS",
  };
  for (const key of data.metadata.layout.pages.flatMap((p) => [
    ...p.main,
    ...p.sidebar,
  ])) {
    const s =
      key === "summary"
        ? data.summary
        : (data.sections[key] ?? data.customSections.find((s) => s.id === key));
    if (!s || s.hidden) continue;
    const type = s.type || key;
    const lines = [];
    if ("content" in s) {
      if (plain(s.content)) lines.push(plain(s.content));
    } else
      for (const e of s.items.filter((e) => !e.hidden)) {
        const parts = (...xs) => xs.filter(Boolean).join(" | ");
        if (type === "experience") {
          const jobs = e.roles?.length
            ? e.roles.map((r) => ({
                ...r,
                company: e.company,
                location: r.location || e.location,
              }))
            : [e];
          for (const j of jobs) {
            lines.push(
              parts(
                `**${j.position || "Job title"}**`,
                j.company,
                j.location,
                dates(j.period),
              ),
            );
            if (plain(j.description))
              lines.push(
                ...plain(j.description)
                  .split("\n")
                  .filter(Boolean)
                  .map((l) =>
                    /^[*\-] /.test(l) ? "* " + l.slice(2) : "* " + l,
                  ),
              );
          }
        } else if (type === "education") {
          lines.push(
            parts(
              `**${e.degree || e.area || "Education"}**`,
              e.school,
              dates(e.period),
            ),
          );
          if (e.degree && areaBeside(e.degree, e.area)) lines.push(e.area);
          if (e.grade) lines.push(e.grade);
          if (e.location) lines.push(e.location);
          if (plain(e.description)) lines.push(plain(e.description));
        } else if (type === "skills") {
          lines.push(
            `**${e.name || "Skills"}:** ${e.keywords?.join(", ") || e.proficiency || ""}`,
          );
        } else {
          const fields = [
            "name",
            "title",
            "position",
            "company",
            "organization",
            "school",
            "degree",
            "network",
            "username",
            "language",
            "fluency",
            "awarder",
            "issuer",
            "publisher",
            "location",
            "period",
            "date",
            "phone",
          ];
          const header = fields
            .map((f) => e[f])
            .filter((v) => typeof v === "string" && v);
          if (e.website?.url) header.push(e.website.url);
          if (e.keywords?.length) header.push(e.keywords.join(", "));
          if (header.length) lines.push(header.join(" | "));
          if (plain(e.description || e.content))
            lines.push(plain(e.description || e.content));
        }
      }
    if (lines.length)
      out.push(headings[key] || (s.title || type).toUpperCase(), ...lines, "");
  }
  return out.join("\n").trimEnd();
}
