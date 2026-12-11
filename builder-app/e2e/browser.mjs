import { chromium } from "playwright";
import { access, readdir } from "node:fs/promises";
import path from "node:path";
const exists = async (file) => {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
};
export async function launchBrowser() {
  if (await exists(chromium.executablePath()))
    return chromium.launch({ headless: true });
  const location =
    process.env.LOCALAPPDATA &&
    path.join(process.env.LOCALAPPDATA, "ms-playwright");
  if (location) {
    const revisions = (await readdir(location))
      .filter((name) => name.startsWith("chromium_headless_shell-"))
      .sort(
        (a, b) => Number(b.split("-").at(-1)) - Number(a.split("-").at(-1)),
      );
    for (const revision of revisions) {
      const executablePath = path.join(
        location,
        revision,
        "chrome-headless-shell-win64/chrome-headless-shell.exe",
      );
      if (await exists(executablePath))
        return chromium.launch({ headless: true, executablePath });
    }
  }
  throw new Error(
    "Install Playwright Chromium before running smoke (see README.md).",
  );
}
