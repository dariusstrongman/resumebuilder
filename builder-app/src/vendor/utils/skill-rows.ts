/** One shared rule for what a skills item prints, used by the PDF, the preview and the Word file.
 * B-001/B-002 (12-24): a skill typed only in the "Skill" box used to count as content for the download button but never
 * printed. Now every typed box reaches the file: keywords print as before, a name with no keywords prints as the skill
 * itself, and a real group name (anything but the guided builder's own "Skills") labels its keywords. */
export type SkillLike = { name?: string; proficiency?: string; keywords?: string[]; hidden?: boolean };
export type SkillRow = { label: string; values: string[] };

const GUIDED_NAME = /^skills$/i;

export function skillRows(items: SkillLike[]): SkillRow[] {
	const rows: SkillRow[] = [];
	for (const item of items) {
		if (item.hidden) continue;
		const name = (item.name ?? "").trim();
		const level = (item.proficiency ?? "").trim();
		const keywords = (item.keywords ?? []).map((k) => k.trim()).filter(Boolean);
		const named = name && !GUIDED_NAME.test(name);
		const shown = level ? `${name} (${level})` : name;
		if (keywords.length) rows.push({ label: named ? shown : "", values: keywords });
		else if (named) rows.push({ label: "", values: [shown] });
	}
	return rows;
}
