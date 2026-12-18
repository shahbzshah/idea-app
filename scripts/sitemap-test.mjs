#!/usr/bin/env node
/**
 * Site Map regression tests (deterministic WORKFLOW/UI parsing, merging, caps, render).
 * Run: node scripts/sitemap-test.mjs (or npm run test:sitemap)
 */

process.removeAllListeners("warning");

const {
  SITE_MAP_MAX_NODES,
  SITE_MAP_MAX_DEPTH,
  buildSiteMap,
  classifySiteNode,
  renderSiteMapMarkdown,
} = await import("../src/lib/sitemap.ts");

let passed = 0;
let failed = 0;
function ok(name, cond, detail = "") {
  if (cond) {
    passed++;
    console.log(`PASS ${name}${detail ? " - " + detail : ""}`);
  } else {
    failed++;
    console.log(`FAIL ${name}${detail ? " - " + detail : ""}`);
  }
}

function walkTree(node, visitor, depth = 0) {
  if (!node) return;
  visitor(node, depth);
  for (const child of node.children ?? []) walkTree(child, visitor, depth + 1);
}

function findNode(root, name) {
  let found = null;
  walkTree(root, (node) => {
    if (!found && node.name === name) found = node;
  });
  return found;
}

function collectNames(root) {
  const names = [];
  walkTree(root, (node) => names.push(node.name));
  return names;
}

function childNames(node) {
  return (node?.children ?? []).map((child) => child.name);
}

function sameList(a, b) {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function maxTreeLevel(root) {
  let max = 0;
  walkTree(root, (_node, depth) => {
    max = Math.max(max, depth + 1);
  });
  return max;
}

// --- Fixtures -------------------------------------------------------------
const freelancerWorkflow = [
  "## 3. Text-Based Navigation Map",
  "",
  "```",
  "[Authentication Gate] (Email/Password + Google OAuth)",
  " │",
  " └──► [Dashboard Overview] (`dashboard-overview.html`)",
  "       ├── Sidebar Nav ──► [Invoices Management] (`invoices-management.html`)",
  "       │                    ├── Action: View Invoice Details",
  "       │                    └── Action: Send Reminder",
  "       │",
  "       ├── Sidebar Nav ──► [Project Timelines] (`project-timelines.html`)",
  "       │                    └── Action: Filter by Timeline / Milestones / List",
  "       │",
  "       ├── Sidebar Nav ──► [Client Reminders] (`client-reminders.html`)",
  "       │                    └── Action: Edit Automation Templates",
  "       │",
  "       └── Sidebar Nav ──► [Settings & Profile] (`settings-profile.html`)",
  "                            ├── Profile & Business Identity",
  "                            └── Integrations",
  "```",
].join("\n");

const freelancerUi = [
  "## Screen Inventory",
  "",
  "### 1. Dashboard Overview",
  "",
  "### 2. Invoices Management",
  "",
  "### 3. Project Timelines",
  "",
  "### 4. Client Reminders",
  "",
  "### 5. Settings & Profile",
  "",
  "### Coverage & Gaps",
  "",
  "### Missing Screens",
].join("\n");

const keepWorkflow = [
  "## 1. Navigation Map",
  "",
  "```",
  "ROOT (app launch)",
  "├── [First run only] S0 Onboarding & Provider Link",
  '├── "Work locally only" ──► S1 Home Dashboard',
  "└── MAIN SHELL — bottom tab bar (4 tabs)",
  "      ├── TAB 1 ── S1 Home Dashboard",
  "      │     ├── tap note ─────────────► S2 Note Editor",
  "      ├── TAB 2 ── S4 Sync & Backup Center",
  "      ├── TAB 3 ── S5 Privacy & Security",
  "      └── TAB 4 ── S6 Diagnostics & Settings",
  "```",
  "",
  "| ID | Screen | Role |",
  "| --- | --- | --- |",
  "| S1 | Home Dashboard | Main |",
  "| S2 | Note Editor | Detail |",
  "| S4 | Sync & Backup Center | Main |",
  "| S5 | Privacy & Security | Main |",
  "| S6 | Diagnostics & Settings | Settings |",
  "",
  "| ID | Proposed screen/sheet | Notes |",
  "| --- | --- | --- |",
  "| S0 | Onboarding & Provider Link | First run |",
  "| S7 | Premium / Paywall | Proposed |",
].join("\n");

const keepReparentWorkflow = [
  "## 1. Navigation Map",
  "",
  "```",
  "ROOT (app launch)",
  "└── MAIN SHELL — bottom tab bar (4 tabs)",
  "      ├── TAB 1 ── S1 Home Dashboard",
  "      │     ├── tap sync badge ────────────► S4 Sync & Backup Center",
  "      │     └── tap note ──────────────────► S2 Note Editor",
  "      ├── TAB 2 ── S4 Sync & Backup Center",
  "      │     └── back ──────────────────────► S2 Note Editor",
  "```",
  "",
  "| ID | Screen | Role |",
  "| --- | --- | --- |",
  "| S1 | Home Dashboard | Main |",
  "| S2 | Note Editor | Detail |",
  "| S4 | Sync & Backup Center | Main |",
].join("\n");

const expenseWorkflow = [
  "## 2. Navigation Map",
  "",
  "### Level 0: Root (Expo Router)",
  "- `(auth)/` (Sign-in, Sign-up, Password Recovery)",
  "- `(app)/` (The main authenticated experience)",
  "",
  "### Level 1: Main Tab Bar (Bottom Navigation)",
  "- `/(app)/dashboard` (Home)",
  "- `/(app)/transactions` (Ledger & Entry)",
  "- `/(app)/budgets` (Limits & Alerts)",
  "- `/(app)/reports` (Analytics & Export)",
  "- `/(app)/settings` (Collaboration & Security)",
  "",
  "### Level 2: Screen-to-Screen Connections",
  '- **Dashboard** $\\rightarrow$ `transactions` (via "See all" or FAB)',
  '- **Dashboard** $\\rightarrow$ `budgets` (via "Dining Out at 82%..." warning card)',
  "- **Transactions** $\\rightarrow$ `Transaction Detail` (New)",
  "- **Budgets** $\\rightarrow$ `Edit Limits` (Modal)",
  "- **Reports** $\\rightarrow$ `Export Modal` (PDF/CSV selection)",
  "- **Settings** $\\rightarrow$ `Household Invite` (Modal)",
  "- **Settings** $\\rightarrow$ `Restore Snapshot` (Modal)",
].join("\n");

const expenseUi = [
  "## 1. Screens",
  "",
  "### Dashboard",
  "",
  "### Ledger & Entry",
  "",
  "### Limits & Alerts",
  "",
  "### Analytics & Export",
  "",
  "### Collaboration & Security",
  "",
  "### Household Collaboration & Settings",
].join("\n");

const parentChildWorkflow = ["## Navigation Map", "", "Parent → Child"].join("\n");
const arrowWorkflow = ["## Navigation Map", "", "A -> B"].join("\n");
const nestedBulletsWorkflow = [
  "## Navigation Map",
  "",
  "- Dashboard",
  "  - Reports",
  "    - Invoice Detail",
].join("\n");
const multiRootArrowWorkflow = [
  "## Navigation Map",
  "",
  "A → B",
  "C → D",
].join("\n");

const uiOnlyDoc = [
  "## Screen Inventory",
  "",
  "### 1. Dashboard Overview",
  "",
  "### 2.1 Invoices Management",
  "",
  "### Missing from Design (Gaps)",
  "",
  "### 3. Not A Screen",
].join("\n");

const mergeWorkflow = [
  "## Navigation Map",
  "",
  "```",
  "[Dashboard Overview] (`dashboard.html`)",
  " └──► [Invoices Management] (`invoices.html`)",
  "```",
].join("\n");

const mergeUi = [
  "## Screen Inventory",
  "",
  "### 1. Dashboard Overview",
  "",
  "### 2. Invoices Management",
  "",
  "### 3. Reports & Analytics",
].join("\n");

const crowdedChildLines = Array.from(
  { length: SITE_MAP_MAX_NODES + 1 },
  (_, i) => `  - Screen ${String(i + 1).padStart(2, "0")}`,
);
const crowdedWorkflow = ["## Navigation Map", "", "- Home", ...crowdedChildLines].join("\n");

const deepBulletsWorkflow = [
  "## Navigation Map",
  "",
  "- Level One",
  "  - Level Two",
  "    - Level Three",
  "      - Level Four",
  "        - Level Five",
  "          - Level Six",
].join("\n");

// --- 1. Freelancers-style ASCII tree --------------------------------------
const freelancerResult = buildSiteMap({
  title: "Freelancers",
  workflow: freelancerWorkflow,
  ui: freelancerUi,
});
ok(
  "freelancers: source docs with workflow and ui",
  freelancerResult.source === "docs" && freelancerResult.hasWorkflow === true && freelancerResult.hasUi === true,
);
ok(
  "freelancers: single auth root Authentication Gate",
  freelancerResult.tree?.name === "Authentication Gate" && freelancerResult.tree?.type === "auth",
  freelancerResult.tree?.name,
);
ok(
  "freelancers: nodeCount 6 with no duplicate UI merges",
  freelancerResult.nodeCount === 6 && freelancerResult.totalNodeCount === 6,
  `nodeCount=${freelancerResult.nodeCount} total=${freelancerResult.totalNodeCount}`,
);
const flDashboard = findNode(freelancerResult.tree, "Dashboard Overview");
ok(
  "freelancers: Dashboard Overview is main child of root",
  flDashboard?.type === "main" &&
    freelancerResult.tree?.children.length === 1 &&
    freelancerResult.tree.children[0] === flDashboard,
  `type=${flDashboard?.type}`,
);
ok(
  "freelancers: Dashboard Overview has four expected children",
  sameList(childNames(flDashboard), [
    "Invoices Management",
    "Project Timelines",
    "Client Reminders",
    "Settings & Profile",
  ]),
  childNames(flDashboard).join(", "),
);
ok(
  "freelancers: child types classify correctly",
  findNode(freelancerResult.tree, "Invoices Management")?.type === "commerce" &&
    findNode(freelancerResult.tree, "Project Timelines")?.type === "detail" &&
    findNode(freelancerResult.tree, "Client Reminders")?.type === "detail" &&
    findNode(freelancerResult.tree, "Settings & Profile")?.type === "settings",
  [
    findNode(freelancerResult.tree, "Invoices Management")?.type,
    findNode(freelancerResult.tree, "Project Timelines")?.type,
    findNode(freelancerResult.tree, "Client Reminders")?.type,
    findNode(freelancerResult.tree, "Settings & Profile")?.type,
  ].join(", "),
);
const flNames = collectNames(freelancerResult.tree);
ok(
  "freelancers: action/profile/integration lines are not nodes",
  !flNames.some(
    (name) =>
      /^Action\b/i.test(name) ||
      name === "Profile & Business Identity" ||
      name === "Integrations",
  ),
  flNames.join(", "),
);
ok(
  "freelancers: file refs stripped from names",
  flNames.every((name) => !/\.html?/i.test(name) && !/[`()*]/.test(name)),
  flNames.join(", "),
);
ok(
  "freelancers: no duplicate node names",
  flNames.length === 6 && new Set(flNames).size === flNames.length,
);

// --- 2. Keep-style symbolic IDs + inventory tables ------------------------
const keepResult = buildSiteMap({ title: "Keep", workflow: keepWorkflow });
ok(
  "keep: source docs with workflow only",
  keepResult.source === "docs" && keepResult.hasWorkflow === true && keepResult.hasUi === false,
);
const keepTree = keepResult.tree;
ok(
  "keep: synthetic Home root with five branches",
  keepTree?.name === "Home" && keepTree?.children.length === 5,
  childNames(keepTree).join(", "),
);
ok(
  "keep: branch names resolved from inventory tables",
  sameList(childNames(keepTree), [
    "Onboarding & Provider Link",
    "Home Dashboard",
    "Sync & Backup Center",
    "Privacy & Security",
    "Diagnostics & Settings",
  ]),
  childNames(keepTree).join(", "),
);
ok(
  "keep: branch types classify correctly",
  findNode(keepTree, "Onboarding & Provider Link")?.type === "auth" &&
    findNode(keepTree, "Home Dashboard")?.type === "main" &&
    findNode(keepTree, "Sync & Backup Center")?.type === "main" &&
    findNode(keepTree, "Privacy & Security")?.type === "main" &&
    findNode(keepTree, "Diagnostics & Settings")?.type === "settings",
  [
    findNode(keepTree, "Onboarding & Provider Link")?.type,
    findNode(keepTree, "Home Dashboard")?.type,
    findNode(keepTree, "Sync & Backup Center")?.type,
    findNode(keepTree, "Privacy & Security")?.type,
    findNode(keepTree, "Diagnostics & Settings")?.type,
  ].join(", "),
);
const keepHome = findNode(keepTree, "Home Dashboard");
ok(
  "keep: Note Editor appears as child of Home Dashboard",
  keepHome?.children.some((child) => child.name === "Note Editor") === true &&
    findNode(keepTree, "Note Editor")?.type === "content",
  childNames(keepHome).join(", "),
);
const keepNames = collectNames(keepTree);
ok(
  "keep: ROOT and MAIN SHELL are not nodes",
  !keepNames.some((name) => /^ROOT\b/i.test(name) || /^MAIN SHELL\b/i.test(name)),
  keepNames.join(", "),
);
ok(
  "keep: no duplicate S4 nodes",
  keepNames.filter((name) => name === "Sync & Backup Center").length === 1 &&
    keepResult.nodeCount === keepNames.length &&
    keepResult.nodeCount === 7,
  `nodeCount=${keepResult.nodeCount}`,
);
ok(
  "keep: IDs resolved to names, not raw S#",
  keepNames.every((name) => !/\bS\d+\b/.test(name)),
  keepNames.join(", "),
);

// --- 2b. Keep-style structural reparenting of duplicate nodes --------------
const keepReparentResult = buildSiteMap({ title: "Keep Reparent", workflow: keepReparentWorkflow });
const keepReparentTree = keepReparentResult.tree;
const keepReparentHome = findNode(keepReparentTree, "Home Dashboard");
ok(
  "keep reparent: Sync & Backup Center is top-level sibling of Home Dashboard",
  keepReparentTree?.name === "Home" &&
    keepReparentTree.children.some((child) => child.name === "Sync & Backup Center") &&
    keepReparentTree.children.some((child) => child.name === "Home Dashboard") &&
    !childNames(keepReparentHome).includes("Sync & Backup Center"),
  "root=" + keepReparentTree?.name + " children=" + childNames(keepReparentTree).join(", "),
);
ok(
  "keep reparent: action-only Note Editor stays under Home Dashboard",
  sameList(childNames(keepReparentHome), ["Note Editor"]) &&
    findNode(keepReparentTree, "Note Editor") !== null,
  childNames(keepReparentHome).join(", "),
);
ok(
  "keep reparent: no duplicate S4 nodes and count stays stable",
  collectNames(keepReparentTree).filter((name) => name === "Sync & Backup Center").length === 1 &&
    keepReparentResult.nodeCount === 4,
  "nodeCount=" + keepReparentResult.nodeCount,
);

// --- 3. Expense-style level/route bullets ---------------------------------
const expenseResult = buildSiteMap({
  title: "Expense Tracker",
  workflow: expenseWorkflow,
  ui: expenseUi,
});
ok(
  "expense: source docs with workflow and ui",
  expenseResult.source === "docs" && expenseResult.hasWorkflow === true && expenseResult.hasUi === true,
);
const expenseTree = expenseResult.tree;
ok(
  "expense: Home root with four tab children",
  expenseTree?.name === "Home" &&
    expenseTree?.type === "main" &&
    sameList(childNames(expenseTree), [
      "Ledger & Entry",
      "Limits & Alerts",
      "Analytics & Export",
      "Collaboration & Security",
    ]),
  childNames(expenseTree).join(", "),
);
ok(
  "expense: Ledger & Entry has Transaction Detail",
  sameList(childNames(findNode(expenseTree, "Ledger & Entry")), ["Transaction Detail"]),
  childNames(findNode(expenseTree, "Ledger & Entry")).join(", "),
);
ok(
  "expense: Limits & Alerts has Edit Limits",
  sameList(childNames(findNode(expenseTree, "Limits & Alerts")), ["Edit Limits"]),
  childNames(findNode(expenseTree, "Limits & Alerts")).join(", "),
);
ok(
  "expense: Analytics & Export has Export Modal",
  sameList(childNames(findNode(expenseTree, "Analytics & Export")), ["Export Modal"]),
  childNames(findNode(expenseTree, "Analytics & Export")).join(", "),
);
ok(
  "expense: Collaboration & Security has invite and restore",
  sameList(childNames(findNode(expenseTree, "Collaboration & Security")), [
    "Household Invite",
    "Restore Snapshot",
  ]),
  childNames(findNode(expenseTree, "Collaboration & Security")).join(", "),
);
const expenseNames = collectNames(expenseTree);
ok(
  "expense: no route-group nodes",
  !expenseNames.some((name) => /\(auth\)|\(app\)/.test(name) || /^\(.*\)\/?$/.test(name)),
  expenseNames.join(", "),
);
ok(
  "expense: no (New)/(Modal) suffixes",
  !expenseNames.some((name) => /\((?:new|modal)\)/i.test(name)),
  expenseNames.join(", "),
);
ok(
  "expense: no duplicate UI alternate-name sibling",
  !expenseNames.some((name) => /household collaboration/i.test(name)) &&
    expenseTree?.children.length === 4,
  expenseNames.join(", "),
);

// --- 4. Generic shapes ----------------------------------------------------
const parentChildResult = buildSiteMap({ title: "ParentChild", workflow: parentChildWorkflow });
ok(
  "generic Parent → Child: Parent root with Child",
  parentChildResult.tree?.name === "Parent" && sameList(childNames(parentChildResult.tree), ["Child"]),
  `root=${parentChildResult.tree?.name} children=${childNames(parentChildResult.tree).join(", ")}`,
);
const arrowResult = buildSiteMap({ title: "Arrow", workflow: arrowWorkflow });
ok(
  "generic A -> B: A root with B",
  arrowResult.tree?.name === "A" && sameList(childNames(arrowResult.tree), ["B"]),
  `root=${arrowResult.tree?.name} children=${childNames(arrowResult.tree).join(", ")}`,
);
const nestedResult = buildSiteMap({ title: "Nested", workflow: nestedBulletsWorkflow });
ok(
  "generic nested bullets: Dashboard → Reports → Invoice Detail",
  nestedResult.tree?.name === "Dashboard" &&
    sameList(childNames(nestedResult.tree), ["Reports"]) &&
    sameList(childNames(findNode(nestedResult.tree, "Reports")), ["Invoice Detail"]),
  `root=${nestedResult.tree?.name} reports=${childNames(findNode(nestedResult.tree, "Reports")).join(", ")}`,
);
const multiRootResult = buildSiteMap({ title: "Multi", workflow: multiRootArrowWorkflow });
ok(
  "generic multiple roots wrapped under Home",
  multiRootResult.tree?.name === "Home" &&
    sameList(childNames(multiRootResult.tree), ["A", "C"]) &&
    sameList(childNames(findNode(multiRootResult.tree, "A")), ["B"]) &&
    sameList(childNames(findNode(multiRootResult.tree, "C")), ["D"]),
  `root=${multiRootResult.tree?.name} children=${childNames(multiRootResult.tree).join(", ")}`,
);

// --- 5. UI-only and UI merge ----------------------------------------------
const uiOnlyResult = buildSiteMap({ title: "UI Only", ui: uiOnlyDoc });
ok(
  "ui-only: docs from ui with Home root",
  uiOnlyResult.source === "docs" &&
    uiOnlyResult.hasWorkflow === false &&
    uiOnlyResult.hasUi === true &&
    uiOnlyResult.tree?.name === "Home",
  `source=${uiOnlyResult.source} root=${uiOnlyResult.tree?.name}`,
);
ok(
  "ui-only: Dashboard Overview and Invoices Management only",
  sameList(childNames(uiOnlyResult.tree), ["Dashboard Overview", "Invoices Management"]) &&
    uiOnlyResult.nodeCount === 3,
  childNames(uiOnlyResult.tree).join(", "),
);
const uiOnlyNames = collectNames(uiOnlyResult.tree);
ok(
  "ui-only: coverage/gap/not-a-screen headings excluded",
  !uiOnlyNames.some((name) => /coverage|gap|missing|not a screen/i.test(name)),
  uiOnlyNames.join(", "),
);

const mergeResult = buildSiteMap({ title: "Merge", workflow: mergeWorkflow, ui: mergeUi });
const mergeRoot = mergeResult.tree;
ok(
  "ui merge: new UI heading attaches under Home-like node",
  mergeRoot?.name === "Dashboard Overview" &&
    sameList(childNames(mergeRoot), ["Invoices Management", "Reports & Analytics"]) &&
    mergeResult.nodeCount === 3 &&
    mergeResult.hasWorkflow === true &&
    mergeResult.hasUi === true,
  `root=${mergeRoot?.name} children=${childNames(mergeRoot).join(", ")}`,
);

// --- 6. Feature fallback and empty ----------------------------------------
const featureResult = buildSiteMap({
  title: "X",
  features: ["Track habits", "Track habits", "Weekly charts"],
});
ok("feature fallback: source features", featureResult.source === "features", featureResult.source);
ok(
  "feature fallback: Home main root with two deduped children",
  featureResult.tree?.name === "Home" &&
    featureResult.tree?.type === "main" &&
    sameList(childNames(featureResult.tree), ["Track habits", "Weekly charts"]),
  childNames(featureResult.tree).join(", "),
);
ok(
  "feature fallback: totalNodeCount 3 and nodeCount 3",
  featureResult.totalNodeCount === 3 &&
    featureResult.nodeCount === 3 &&
    featureResult.hasWorkflow === false &&
    featureResult.hasUi === false,
  `nodeCount=${featureResult.nodeCount}`,
);
const emptyResult = buildSiteMap({ title: "Empty" });
ok(
  "empty: tree null, source empty, nodeCount 0",
  emptyResult.tree === null &&
    emptyResult.source === "empty" &&
    emptyResult.nodeCount === 0 &&
    emptyResult.totalNodeCount === 0 &&
    emptyResult.truncated === false &&
    emptyResult.depthCapped === false,
  `source=${emptyResult.source}`,
);

// --- 7. Caps --------------------------------------------------------------
ok(
  "caps: max nodes 60 and max depth 4",
  SITE_MAP_MAX_NODES === 60 && SITE_MAP_MAX_DEPTH === 4,
  `${SITE_MAP_MAX_NODES}/${SITE_MAP_MAX_DEPTH}`,
);
const crowdedResult = buildSiteMap({ title: "Crowded", workflow: crowdedWorkflow });
ok(
  "caps: more than 60 nodes truncates at 60",
  crowdedResult.truncated === true &&
    crowdedResult.nodeCount === 60 &&
    crowdedResult.totalNodeCount > 60,
  `nodeCount=${crowdedResult.nodeCount} total=${crowdedResult.totalNodeCount} truncated=${crowdedResult.truncated}`,
);
const deepResult = buildSiteMap({ title: "Deep", workflow: deepBulletsWorkflow });
ok(
  "caps: deep nested list sets depthCapped",
  deepResult.depthCapped === true,
  `depthCapped=${deepResult.depthCapped} nodeCount=${deepResult.nodeCount}`,
);
ok(
  "caps: no node deeper than level 4",
  deepResult.tree !== null && maxTreeLevel(deepResult.tree) <= 4,
  `maxLevel=${maxTreeLevel(deepResult.tree)}`,
);

// --- 8. classifySiteNode --------------------------------------------------
ok("classify: Authentication Gate is auth", classifySiteNode("Authentication Gate", 0) === "auth");
ok("classify: Settings & Profile is settings", classifySiteNode("Settings & Profile", 2) === "settings");
ok("classify: Invoices Management is commerce", classifySiteNode("Invoices Management", 2) === "commerce");
ok(
  "classify: Dashboard Overview is main at depth 0/1",
  classifySiteNode("Dashboard Overview", 0) === "main" &&
    classifySiteNode("Dashboard Overview", 1) === "main",
);
ok("classify: detail-ish name at depth 3 is detail", classifySiteNode("Project Details", 3) === "detail");
ok("classify: Notes feed is content", classifySiteNode("Notes feed", 2) === "content");

// --- 9. renderSiteMapMarkdown ---------------------------------------------
const featureMd = renderSiteMapMarkdown(featureResult, { ideaTitle: "X" });
ok(
  "render features: title and source line",
  featureMd.includes("# Site Map — X") && featureMd.includes("Built from the idea's feature list"),
);
ok(
  "render features: tree, flowchart, and Home edge",
  featureMd.includes("- Home") &&
    featureMd.includes("flowchart TD") &&
    featureMd.includes('n1["Home"] --> n2["Track habits"]'),
);
ok(
  "render features: ends with newline",
  featureMd.endsWith("\n") && !featureMd.endsWith("\n\n"),
);

const docsMd = renderSiteMapMarkdown(freelancerResult, { ideaTitle: "Freelancers" });
ok(
  "render docs: WORKFLOW+UI description and flowchart",
  docsMd.includes("# Site Map — Freelancers") &&
    docsMd.includes("Built from the WORKFLOW and UI documents.") &&
    docsMd.includes("flowchart TD"),
);

const emptyMd = renderSiteMapMarkdown(emptyResult, { ideaTitle: "Empty" });
ok(
  "render empty: generate WORKFLOW prompt and no flowchart",
  emptyMd.includes("generate the WORKFLOW document first") &&
    !emptyMd.includes("flowchart TD") &&
    emptyMd.endsWith("\n"),
);

const quotedResult = {
  tree: { id: "say-hi", name: 'Say "Hi"', type: "main", children: [] },
  source: "docs",
  nodeCount: 1,
  totalNodeCount: 1,
  truncated: false,
  depthCapped: false,
  hasWorkflow: true,
  hasUi: false,
};
const quotedMd = renderSiteMapMarkdown(quotedResult, { ideaTitle: "Quotes" });
ok(
  "render mermaid escapes double quotes to single quotes",
  quotedMd.includes(`n1["Say 'Hi'"]`) && !quotedMd.includes('n1["Say "Hi""]'),
);

const crowdedMd = renderSiteMapMarkdown(crowdedResult, { ideaTitle: "Crowded" });
const deepMd = renderSiteMapMarkdown(deepResult, { ideaTitle: "Deep" });
ok(
  "render truncated: shows first 60 screens line",
  crowdedMd.includes("Showing the first 60 screens."),
);
ok(
  "render depth capped: shows depth cap line",
  deepMd.includes("Depth capped at 4 levels."),
);

const sanityMd = renderSiteMapMarkdown(buildSiteMap({ title: "T", features: ["A"] }), {
  ideaTitle: "T",
});
ok(
  "render sanity: buildSiteMap feature result renders cleanly",
  sanityMd.startsWith("# Site Map — T\n") &&
    sanityMd.includes("- Home\n  - A") &&
    sanityMd.includes('n1["Home"] --> n2["A"]') &&
    sanityMd.endsWith("\n"),
);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
console.log("ALL PASS");
