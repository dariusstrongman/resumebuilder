// Use the app's single sample factory in Node acceptance checks, without a second fixture.
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
const root = fileURLToPath(new URL("../src/", import.meta.url));
registerHooks({
  resolve(specifier, context, next) {
    let file;
    if (specifier.startsWith("@reactive-resume/"))
      file = path.join(
        root,
        "vendor",
        specifier.slice("@reactive-resume/".length),
      );
    else if (
      specifier.startsWith(".") &&
      context.parentURL?.startsWith("file:")
    )
      file = fileURLToPath(new URL(specifier, context.parentURL));
    if (file) {
      for (const suffix of ["", ".ts", "/index.ts"]) {
        if (existsSync(file + suffix) && /\.(ts|json)$/.test(file + suffix))
          return { url: pathToFileURL(file + suffix).href, shortCircuit: true };
      }
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.startsWith("file:") && url.endsWith(".ts"))
      return {
        format: "module",
        source: stripTypeScriptTypes(readFileSync(new URL(url), "utf8")),
        shortCircuit: true,
      };
    if (url.startsWith(pathToFileURL(root).href) && url.endsWith(".json"))
      return {
        format: "module",
        source: "export default " + readFileSync(new URL(url), "utf8"),
        shortCircuit: true,
      };
    return next(url, context);
  },
});
