import { readFileSync, readdirSync } from "node:fs";
import { parsers } from "prettier/plugins/babel";

const src = new URL("../src/", import.meta.url);
const parse = (source, path) =>
  parsers["babel-ts"].parse(source, { filepath: path }).program;
const failures = [];
const requireRule = (condition, message) => {
  if (!condition) failures.push(message);
};

function walk(node, visit, owner) {
  if (!node || typeof node.type !== "string") return;
  if (node.type === "FunctionDeclaration" || node.type === "VariableDeclarator") {
    const name = node.id?.name;
    if (/^[A-Z]/.test(name ?? "") && (
      node.type === "FunctionDeclaration" ||
      ["ArrowFunctionExpression", "FunctionExpression"].includes(node.init?.type)
    )) owner = node;
  }
  visit(node, owner);
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) value.forEach((child) => walk(child, visit, owner));
    else walk(value, visit, owner);
  }
}

const call = (node) => ["CallExpression", "OptionalCallExpression"].includes(node.type);
const tag = (node) => node.openingElement?.name?.name;
const attr = (node, name) => node.openingElement?.attributes?.find(
  (attribute) => attribute.name?.name === name,
);
const text = (node) => (node.children ?? []).map((child) => {
  if (child.type === "JSXText") return child.value;
  if (child.expression?.type === "StringLiteral") return child.expression.value;
  if (child.expression?.type === "LogicalExpression" && child.expression.right.type === "StringLiteral")
    return child.expression.right.value; // {label ?? "Download"}
  return text(child);
}).join("").trim();

function scan(path, source) {
  const tree = parse(source, path);
  const guarded = new Set();
  const entries = [];
  walk(tree, (node, owner) => {
    if (call(node) && node.callee.name === "downloadReadiness" && owner)
      guarded.add(owner);
    const isButton = /^(button|Button)$/.test(tag(node) ?? "") &&
      /^Download(?:\s|$)/i.test(text(node));
    const opensDialog = tag(node) === "DownloadDialog" ||
      (call(node) && node.callee.name === "setDownloadOpen" &&
        node.arguments[0]?.type === "BooleanLiteral" && node.arguments[0].value);
    if (isButton || opensDialog) entries.push({ node, owner, isButton });
  });
  for (const { node, owner, isButton } of entries) {
    const here = `${path}:${node.loc.start.line}`;
    requireRule(guarded.has(owner), `${here}: use downloadReadiness in this component`);
    if (isButton)
      requireRule(
        attr(node, "disabled") && attr(node, "aria-disabled") && attr(node, "onClick"),
        `${here}: Download needs disabled, aria-disabled and a guarded click handler`,
      );
  }
  return tree;
}

const files = new Map();
for (const path of readdirSync(src, { recursive: true })) {
  if (!/\.[jt]sx?$/.test(path)) continue;
  const key = path.replaceAll("\\", "/");
  files.set(key, scan(key, readFileSync(new URL(key, src), "utf8")));
}

function find(path, predicate) {
  const matches = [];
  walk(files.get(path), (node, owner) => {
    if (predicate(node, owner)) matches.push(node);
  });
  return matches;
}

const sessions = find("paywall.ts", (node) =>
  node.type === "ObjectExpression" && node.properties.some(
    (property) => property.key?.name === "action" && ["create_session", "use_pack"].includes(property.value?.value),
  ),
);
requireRule(
  sessions.length >= 2 && sessions.every((session) =>
    session.properties.some((property) => property.key?.name === "content"),
  ),
  "F2: every create_session and use_pack body must send content (the server refuses a new charge or credit spend without it)",
);

const hasChoice = (file, component) =>
  find(file, (node) => tag(node) === component && attr(node, "onPageChoiceChange")).length > 0;
requireRule(
  hasChoice("journey.tsx", "JourneyPreview") &&
    hasChoice("journey-preview.tsx", "Preview") &&
    hasChoice("app.tsx", "Preview") &&
    find("preview.tsx", (node) =>
      tag(node) === "PageChoice" && attr(node, "onChange"),
    ).length === 1 &&
    find("preview.tsx", (node) =>
      call(node) && node.callee.name === "pageChoiceNote" &&
      node.arguments[1]?.object?.name === "doc" &&
      node.arguments[1]?.property?.name === "numPages",
    ).length === 1,
  "F3: Review and the full builder must show PageChoice and a note based on the rendered page count",
);

const formatRows = find("download-dialog.tsx", (node) =>
  node.children?.some((child) => tag(child) === "dt" && text(child) === "Format"),
);
requireRule(
  formatRows.length === 1 &&
    formatRows[0].children.some((child) =>
      tag(child) === "dd" &&
      child.children.length === 1 &&
      child.children[0].expression?.test?.name === "free" &&
      child.children[0].expression?.alternate?.name === "DOWNLOAD_FORMAT",
    ) &&
    find("paywall.ts", (node) =>
      node.type === "VariableDeclarator" &&
      node.id.name === "DOWNLOAD_FORMAT" &&
      node.init?.value === "PDF + Word",
    ).length === 1 &&
    find("paywall.ts", (node) =>
      node.type === "VariableDeclarator" &&
      node.id.name === "PRICE_LABEL" &&
      node.init?.expressions?.some((expression) => expression.name === "DOWNLOAD_FORMAT"),
    ).length === 1,
  "F9: the Format row and PRICE_LABEL must share DOWNLOAD_FORMAT",
);

// The free PDF: one switch (src/offer.ts) decides, the free button checks it again, and every other file asks the server first.
const dialogSource = readFileSync(new URL("download-dialog.tsx", src), "utf8").replace(/\s+/g, " ");
requireRule(
  /const downloadFree = async \(\) => \{[^}]*!pdfIsFree\(now\.metadata\.template\)[^}]*\breturn;/.test(dialogSource) &&
    (dialogSource.match(/onDownload\("PDF", true\)/g) ?? []).length === 1 &&
    /const a = await check\(\);[^}]*return; if \(!a\.unlocked\) return run\(\); onClose\(\); void onDownload\(kind, false\);/.test(dialogSource),
  "FREE: only the ATSHack look's PDF skips the server's answer",
);

const tracks = (event) => (node) => call(node) &&
  node.callee.property?.name === "track" && node.arguments[0]?.value === event;
const openEvents = find("download-dialog.tsx", (node, owner) =>
  owner?.id.name === "DownloadDialog" && tracks("download_open")(node),
);
const guardedOpen = find("download-dialog.tsx", (node) =>
  node.type === "IfStatement" && node.test.operator === "!" &&
  node.test.argument?.object?.name === "trackedOpen" &&
  node.consequent.body?.some((statement) =>
    statement.expression?.left?.object?.name === "trackedOpen" &&
    statement.expression.right?.value === true,
  ) &&
  node.consequent.body?.some((statement) => statement.expression === openEvents[0]),
);
requireRule(
  openEvents.length === 1 && guardedOpen.length === 1 &&
    find("readiness.ts", tracks("download_blocked")).length === 1,
  "F10: track download_open once per dialog and download_blocked in the readiness helper",
);

if (failures.length) {
  for (const failure of failures) console.error(`FAIL ${failure}`);
  process.exitCode = 1;
} else {
  console.log("PASS download guard, page choice, format and analytics");
}
