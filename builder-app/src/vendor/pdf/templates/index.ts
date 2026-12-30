import type { TemplatePage } from "../document";
import type { Template } from "@reactive-resume/schema/templates";
import { DesignedPage } from "./designed";
import { HousePage } from "../../../house/house-page";
export const getTemplatePage = (template: Template): TemplatePage => (template === "atshack" ? HousePage : DesignedPage);
