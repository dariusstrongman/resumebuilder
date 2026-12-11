import type { TemplatePage } from "../document";
import type { Template } from "@reactive-resume/schema/templates";
import { DesignedPage } from "./designed";
export const getTemplatePage = (_template: Template): TemplatePage => DesignedPage;
