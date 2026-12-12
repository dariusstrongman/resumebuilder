import { z } from "zod";

const strings = z.array(z.string());
export const parsedResumeSchema = z.object({
  name: z.string(),
  headline: z.string(),
  email: z.string(),
  phone: z.string(),
  location: z.string(),
  links: strings,
  summary: z.string(),
  experience: z.array(
    z.object({
      title: z.string(),
      company: z.string(),
      location: z.string(),
      dates: z.string(),
      bullets: strings,
    }),
  ),
  education: z.array(
    z.object({
      degree: z.string(),
      school: z.string(),
      field: z.string(),
      dates: z.string(),
      details: strings,
    }),
  ),
  skills: strings,
  other: z.array(z.object({ heading: z.string(), lines: strings })),
});
export type ParsedResume = z.infer<typeof parsedResumeSchema>;
export const emptyParsedResume = (): ParsedResume => ({
  name: "",
  headline: "",
  email: "",
  phone: "",
  location: "",
  links: [],
  summary: "",
  experience: [],
  education: [],
  skills: [],
  other: [],
});
