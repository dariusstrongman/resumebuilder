import z from "zod";
export const templateSchema = z.enum(["atshack", "modern", "executive", "bold"]);
export type Template = z.infer<typeof templateSchema>;
export const builderTemplates = [
  { id: "atshack", name: "ATSHack", description: "The ATSHack format, with clear black headings." },
  { id: "modern", name: "Modern", description: "A crisp color band and clear section headings." },
  { id: "executive", name: "Executive", description: "An elegant serif name with room to breathe." },
  { id: "bold", name: "Bold", description: "A strong accent bar and thoughtful details." },
] as const;
export type TemplateLayout = { columns: 1 | 2; sidebarSide: "left" | "right" | null; headerPlacement: "full-width" | "main-only" | "sidebar-only"; atsSafe: boolean };
const oneColumn: TemplateLayout = { columns: 1, sidebarSide: null, headerPlacement: "full-width", atsSafe: true };
export const templateLayouts = Object.fromEntries(builderTemplates.map(t => [t.id, oneColumn])) as Record<Template, TemplateLayout>;
