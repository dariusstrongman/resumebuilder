import z from "zod";
export const templateSchema = z.enum(["onyx", "kakuna", "bronzor", "rhyhorn"]);
export type Template = z.infer<typeof templateSchema>;
export const builderTemplates = [
  { id: "onyx", name: "Classic" },
  { id: "kakuna", name: "Modern" },
  { id: "bronzor", name: "Compact" },
  { id: "rhyhorn", name: "Clean" },
] as const;
export type TemplateLayout = { columns: 1 | 2; sidebarSide: "left" | "right" | null; headerPlacement: "full-width" | "main-only" | "sidebar-only"; atsSafe: boolean };
const oneColumn: TemplateLayout = { columns: 1, sidebarSide: null, headerPlacement: "full-width", atsSafe: true };
export const templateLayouts: Record<Template, TemplateLayout> = Object.fromEntries(builderTemplates.map(t => [t.id, oneColumn])) as Record<Template, TemplateLayout>;
