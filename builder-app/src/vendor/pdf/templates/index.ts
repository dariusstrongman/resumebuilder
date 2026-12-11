import type { TemplatePage } from "../document";
import type { Template } from "@reactive-resume/schema/templates";
import { OnyxPage } from "./onyx/OnyxPage";
import { KakunaPage } from "./kakuna/KakunaPage";
import { BronzorPage } from "./bronzor/BronzorPage";
import { RhyhornPage } from "./rhyhorn/RhyhornPage";
const pages: Record<Template, TemplatePage> = { onyx: OnyxPage, kakuna: KakunaPage, bronzor: BronzorPage, rhyhorn: RhyhornPage };
export const getTemplatePage = (template: Template): TemplatePage => pages[template] ?? OnyxPage;
