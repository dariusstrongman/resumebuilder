// Turns the data of a tailored resume (what the live renderer draws) into a builder resume, to compare the two files.
export function fromTailored(item, { blankResume, createEntry, textToHtml }) {
  const source = item.tailored, data = blankResume(), html = (bullets) => textToHtml((bullets ?? []).map((b) => `- ${b}`).join("\n"));
  data.basics.name = source.name ?? ""; data.basics.headline = source.headline ?? "";
  const parts = String(source.contact ?? "").split(" | ");
  for (const part of parts) {
    if (part.includes("@")) data.basics.email = part;
    else if (/^[+(\d][\d ().+-]{6,}$/.test(part)) data.basics.phone = part;
    else if (/\.\w{2,}\//.test(part)) data.basics.website = { url: `https://${part}`, label: part };
    else data.basics.location = part;
  }
  if (source.summary) data.summary.content = textToHtml(source.summary);
  const role = (job) => ({ ...createEntry("experience"), position: job.role, company: job.org, location: job.location ?? "", period: job.dates ?? "", dates: undefined, roles: [], description: html(job.bullets) });
  data.sections.experience.items = (source.experience ?? []).map(role);
  data.sections.projects.items = (source.projects ?? []).map((job) => ({ ...createEntry("projects"), name: [job.role, job.org].filter(Boolean).join(" | "), period: job.dates ?? "", dates: undefined, description: html(job.bullets) }));
  data.sections.skills.items = [
    ...(source.skills ?? []).map((row) => ({ ...createEntry("skills"), name: row.label, keywords: row.items.split(row.items.includes("; ") ? "; " : /, (?![^()]*\))/) })),
    ...(source.certifications?.length ? [{ ...createEntry("skills"), name: "Certifications", keywords: [source.certifications.join("; ")] }] : []),
  ];
  data.sections.education.items = (source.education ?? []).map((row) => ({ ...createEntry("education"), degree: row.degree, area: "", school: row.school, location: row.location ?? "", grade: row.gpa ?? "", period: row.dates ?? "", dates: undefined }));
  return data;
}
