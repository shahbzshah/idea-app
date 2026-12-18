export type SiteNodeType = "auth" | "main" | "detail" | "settings" | "commerce" | "content" | "admin" | "other";

export type SiteNode = {
  id: string;
  name: string;
  type: SiteNodeType;
  children: SiteNode[];
};

export type SiteMapSource = "docs" | "features" | "empty";

export type SiteMapResult = {
  tree: SiteNode | null;
  source: SiteMapSource;
  nodeCount: number;
  totalNodeCount: number;
  truncated: boolean;
  depthCapped: boolean;
  hasWorkflow: boolean;
  hasUi: boolean;
};

export const SITE_MAP_MAX_NODES = 60;
export const SITE_MAP_MAX_DEPTH = 4; // root is level 1; deeper dropped

type RawSiteNode = {
  name: string;
  children?: RawSiteNode[];
};

const AUTH_PATTERN =
  /\b(?:login|log[\s-]?in|sign[\s-]?in|sign[\s-]?up|signup|register|auth|authentication|password|onboarding|verify|verification|otp|gate)\b/;
const SETTINGS_PATTERN =
  /\b(?:settings?|profile|account|preferences|notifications?|integrations?)\b/;
const ADMIN_PATTERN =
  /\b(?:admin|administrator|moderation|moderator|back[\s-]?office|internal)\b/;
const COMMERCE_PATTERN =
  /\b(?:cart|checkout|payment|billing|invoice|invoices|pricing|plans?|subscription|subscribe|paywall|payout|payouts|wallet|transactions?|upgrade)\b/;
const CONTENT_PATTERN =
  /\b(?:article|post|note|notes|feed|library|media|video|gallery|content|messages?|chat|search|explore|repositories?|files?)\b/;

export function classifySiteNode(name: string, depth: number): SiteNodeType {
  const lower = (name ?? "").toLowerCase();
  if (AUTH_PATTERN.test(lower)) return "auth";
  if (SETTINGS_PATTERN.test(lower)) return "settings";
  if (ADMIN_PATTERN.test(lower)) return "admin";
  if (COMMERCE_PATTERN.test(lower)) return "commerce";
  if (CONTENT_PATTERN.test(lower)) return "content";
  return depth <= 1 ? "main" : "detail";
}

export function cleanSiteName(raw: string): string {
  if (!raw) return "";
  let s = String(raw).replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
  s = s.replace(/^\d+(?:\.\d+)*[.):]?\s+/, "").trim();
  for (let i = 0; i < 3; i += 1) {
    const before = s;
    s = s.replace(/\s*\(\s*proposed\s*\)\s*$/i, "").trim();
    s = s.replace(/\s*\(\s*[^()\s]+\.html?\s*\)\s*$/i, "").trim();
    if (s === before) break;
  }
  return s.replace(/\s+/g, " ").trim();
}

export function slugifySiteName(name: string): string {
  const slug = String(name ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "node";
}

function normalizeNameKey(name: string): string {
  const key = name.toLowerCase().replace(/[^a-z0-9]+/g, "");
  return key || name.trim().toLowerCase();
}

function countRawNodes(node: RawSiteNode): number {
  let count = 1;
  for (const child of node.children ?? []) count += countRawNodes(child);
  return count;
}

function uniqueNodeId(base: string, used: Set<string>): string {
  let id = base;
  let suffix = 2;
  while (used.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  used.add(id);
  return id;
}

function finalizeSiteTree(
  raw: RawSiteNode | null,
): Omit<SiteMapResult, "source" | "hasWorkflow" | "hasUi"> {
  if (!raw) {
    return { tree: null, nodeCount: 0, totalNodeCount: 0, truncated: false, depthCapped: false };
  }
  const totalNodeCount = countRawNodes(raw);
  const seen = new Set<string>();
  const usedIds = new Set<string>();
  let nodeCount = 0;
  let truncated = false;
  let depthCapped = false;

  const visit = (rawNode: RawSiteNode, depth: number): SiteNode | null => {
    const level = depth + 1;
    if (level > SITE_MAP_MAX_DEPTH) {
      depthCapped = true;
      return null;
    }
    const name = cleanSiteName(rawNode.name);
    if (!name) return null;
    const key = normalizeNameKey(name);
    if (seen.has(key)) return null;
    if (nodeCount >= SITE_MAP_MAX_NODES) {
      truncated = true;
      return null;
    }
    seen.add(key);
    const id = uniqueNodeId(slugifySiteName(name), usedIds);
    nodeCount += 1;
    const node: SiteNode = {
      id,
      name,
      type: classifySiteNode(name, depth),
      children: [],
    };
    for (const child of rawNode.children ?? []) {
      const kept = visit(child, depth + 1);
      if (kept) node.children.push(kept);
    }
    return node;
  };

  const tree = visit(raw, 0);
  return { tree, nodeCount, totalNodeCount, truncated, depthCapped };
}

function parseFeatureNames(features: string[] | undefined): string[] {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const raw of features ?? []) {
    const name = cleanSiteName(raw ?? "");
    if (!name) continue;
    const key = normalizeNameKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names;
}

type DocHeading = {
  line: number;
  level: number;
  text: string;
};

type LineSection = {
  start: number;
  end: number;
};

type TreeFrame = {
  col: number;
  node: RawSiteNode | null;
};

const NAV_HEADING_PATTERN = /navigation map|information architecture|screen.*map|site ?map/i;
const UI_SECTION_PATTERN = /screen inventory|^screens$|screen list/i;
const UI_EXCLUDE_PATTERN = /coverage|gap|missing|component|inventory|matrix|states?|prompt|planned|journey|flow|not\s+a\s+screen/i;
const HOME_LIKE_PATTERN = /^(?:home|home dashboard|dashboard|dashboard overview|landing|home screen)$/i;
const TREE_STRIP_RE = /^[│├└─►\s]+/;

function parseDocHeadings(lines: string[]): DocHeading[] {
  const headings: DocHeading[] = [];
  let inFence = false;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = /^(#{1,6})\s+(.*)$/.exec(line);
    if (!match) continue;
    const text = match[2].trim().replace(/\s+#+\s*$/, "").trim();
    headings.push({ line: i, level: match[1].length, text });
  }
  return headings;
}

function stripHeadingNumber(text: string): string {
  return text.replace(/^\d+(?:\.\d+)*[.):]?\s+/, "").trim();
}

function extractNavSections(lines: string[]): LineSection[] {
  const headings = parseDocHeadings(lines);
  const matching = headings
    .map((heading) => {
      const next = headings.find(
        (other) => other.line > heading.line && other.level <= heading.level,
      );
      return { line: heading.line, end: next ? next.line : lines.length, text: heading.text };
    })
    .filter((section) => NAV_HEADING_PATTERN.test(section.text));
  const innermost = matching.filter(
    (section) =>
      !matching.some(
        (other) => other !== section && other.line > section.line && other.line < section.end,
      ),
  );
  return innermost.map((section) => ({ start: section.line + 1, end: section.end }));
}

function parseMarkdownTableCells(line: string): string[] {
  const trimmed = line.trim();
  const inner = trimmed.replace(/^\|/, "").replace(/\|$/, "");
  return inner.split("|").map((cell) => cell.trim());
}

function parseScreenInventoryTable(lines: string[]): Map<string, string> {
  const inventory = new Map<string, string>();
  let inFence = false;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (!line.trim().startsWith("|")) continue;
    const headerCells = parseMarkdownTableCells(line).map((cell) =>
      cell.replace(/[*_`]/g, "").trim(),
    );
    const idIdx = headerCells.findIndex((cell) => /^id$/i.test(cell));
    if (idIdx === -1) continue;
    const nameIdx = headerCells.findIndex(
      (cell, idx) => idx !== idIdx && /\b(?:screen|name)\b/i.test(cell),
    );
    if (nameIdx === -1) continue;
    const nextLine = lines[i + 1] ?? "";
    if (!nextLine.trim().startsWith("|")) continue;
    const separators = parseMarkdownTableCells(nextLine);
    if (
      separators.length === 0 ||
      !separators.every((cell) => /^:?-{1,}:?$/.test(cell.replace(/\s+/g, "")))
    ) {
      continue;
    }
    let j = i + 2;
    while (j < lines.length && (lines[j] ?? "").trim().startsWith("|")) {
      const cells = parseMarkdownTableCells(lines[j] ?? "");
      const id = (cells[idIdx] ?? "").replace(/[*_`]/g, "").trim();
      if (/^S\d+$/i.test(id)) {
        const name = cleanSiteName(cells[nameIdx] ?? "");
        const key = id.toUpperCase();
        if (name && !inventory.has(key)) inventory.set(key, name);
      }
      j += 1;
    }
    i = j - 1;
  }
  return inventory;
}

function isRawTreeLine(line: string): boolean {
  if (!line.trim()) return false;
  if (/^\s*(?:#{1,6}\s|\||[-*+]\s|\d+\.\s)/.test(line)) return false;
  if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) return false;
  return /[├└►│]|──|^\s*\[[^\]]+\]|^\s*(?:ROOT|HOME)\b/i.test(line);
}

function collectTreeBlocks(lines: string[], sections: LineSection[]): string[][] {
  const fencedBlocks: string[][] = [];
  let sawFence = false;
  for (const section of sections) {
    let inFence = false;
    let current: string[] = [];
    for (let i = section.start; i < section.end; i += 1) {
      const line = lines[i] ?? "";
      if (/^\s*```/.test(line)) {
        sawFence = true;
        if (!inFence) {
          inFence = true;
          current = [];
        } else {
          inFence = false;
          if (current.length > 0) fencedBlocks.push(current);
          current = [];
        }
        continue;
      }
      if (inFence) current.push(line);
    }
  }
  if (sawFence) return fencedBlocks;
  const rawBlocks: string[][] = [];
  for (const section of sections) {
    const raw: string[] = [];
    for (let i = section.start; i < section.end; i += 1) {
      const line = lines[i] ?? "";
      if (isRawTreeLine(line)) raw.push(line);
    }
    if (raw.length > 0) rawBlocks.push(raw);
  }
  return rawBlocks;
}

function extractBracketName(text: string): string | null {
  const match = /\[([^\]]+)\]/.exec(text);
  if (!match) return null;
  if (/^\s*(?:button|icon|link|badge|action|tooltip)\s*[:=]/i.test(match[1])) return null;
  const name = cleanSiteName(match[1]);
  return name || null;
}

function parseAsciiTreeBlocks(blocks: string[][], inventory: Map<string, string>): RawSiteNode[] {
  const roots: RawSiteNode[] = [];
  const nodeInfo = new Map<string, { node: RawSiteNode; parent: RawSiteNode | null }>();
  const subtreeContains = (root: RawSiteNode, target: RawSiteNode | null): boolean => {
    if (!target) return false;
    if (root === target) return true;
    for (const child of root.children ?? []) {
      if (subtreeContains(child, target)) return true;
    }
    return false;
  };
  for (const block of blocks) {
    const stack: TreeFrame[] = [];
    for (const rawLine of block) {
      if (!rawLine.trim()) continue;
      const line = rawLine.replace(/\s+$/, "");
      if (/^\s*(?:#{1,6}\s|\||[-*+]\s|\d+\.\s|---+\s*$)/.test(line)) continue;
      const connectorIdx = line.search(/[├└]/);
      let col: number;
      if (connectorIdx >= 0) {
        col = connectorIdx;
      } else {
        const leading = /^[ \t]*/.exec(line);
        col = leading ? leading[0].length : 0;
      }
      const label = line.replace(TREE_STRIP_RE, "").trim();
      if (!label) continue;
      if (/^action\s*:/i.test(label)) continue;
      let candidate = label;
      if (label.includes("►")) {
        const arrowIdx = label.indexOf("►");
        const beforeRaw = label
          .slice(0, arrowIdx)
          .replace(/─/g, "")
          .replace(/\s+/g, " ")
          .trim();
        if (/^["'\u201c\u201d\u2018\u2019].*["'\u201c\u201d\u2018\u2019]$/.test(beforeRaw)) continue;
        candidate = label
          .slice(arrowIdx + 1)
          .replace(/^[\s─►]+/, "")
          .trim();
        if (!candidate) continue;
      }
      let name: string | null = null;
      const idMatch = /\bS(\d+)\b/.exec(candidate);
      if (idMatch) {
        const mapped = inventory.get(`S${idMatch[1]}`);
        if (mapped) name = mapped;
      }
      if (!name) {
        const bracket = extractBracketName(candidate);
        if (bracket) name = bracket;
      }
      const isAction = label.includes("►");
      while (stack.length > 0 && stack[stack.length - 1].col >= col) stack.pop();
      if (!name) {
        stack.push({ col, node: null });
        continue;
      }
      const cleaned = cleanSiteName(name);
      if (!cleaned) {
        stack.push({ col, node: null });
        continue;
      }
      const key = normalizeNameKey(cleaned);
      let parent: RawSiteNode | null = null;
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        const frame = stack[i];
        if (frame.node) {
          parent = frame.node;
          break;
        }
      }
      const existing = nodeInfo.get(key);
      if (existing) {
        if (isAction) continue;
        if (parent !== existing.parent && !subtreeContains(existing.node, parent)) {
          if (existing.parent) {
            const siblings = existing.parent.children ?? [];
            const idx = siblings.indexOf(existing.node);
            if (idx >= 0) siblings.splice(idx, 1);
          } else {
            const idx = roots.indexOf(existing.node);
            if (idx >= 0) roots.splice(idx, 1);
          }
          if (parent) {
            if (!parent.children) parent.children = [];
            parent.children.push(existing.node);
          } else {
            roots.push(existing.node);
          }
          existing.parent = parent;
        }
        stack.push({ col, node: existing.node });
        continue;
      }
      const node: RawSiteNode = { name: cleaned, children: [] };
      if (parent) {
        if (!parent.children) parent.children = [];
        parent.children.push(node);
      } else {
        roots.push(node);
      }
      nodeInfo.set(key, { node, parent });
      stack.push({ col, node });
    }
  }
  return roots;
}

function parseUiScreenHeadings(lines: string[]): string[] {
  const headings = parseDocHeadings(lines);
  const names: string[] = [];
  const seen = new Set<string>();
  for (const section of headings) {
    if (!UI_SECTION_PATTERN.test(stripHeadingNumber(section.text))) continue;
    const next = headings.find(
      (other) => other.line > section.line && other.level <= section.level,
    );
    const end = next ? next.line : lines.length;
    for (const heading of headings) {
      if (heading.line <= section.line || heading.line >= end) continue;
      if (heading.level <= section.level) continue;
      const inner = stripHeadingNumber(heading.text);
      if (UI_EXCLUDE_PATTERN.test(inner)) continue;
      if (/^(?:canonical|user story)\b/i.test(inner)) continue;
      const name = cleanSiteName(heading.text);
      if (!name) continue;
      const key = normalizeNameKey(name);
      if (seen.has(key)) continue;
      seen.add(key);
      names.push(name);
    }
  }
  return names;
}

function mergeUiHeadingsIntoTree(roots: RawSiteNode[], uiNames: string[]): RawSiteNode[] {
  if (uiNames.length === 0) return roots;
  const existing = new Set<string>();
  let home: RawSiteNode | null = null;
  const walk = (node: RawSiteNode): void => {
    existing.add(normalizeNameKey(cleanSiteName(node.name)));
    if (home === null && HOME_LIKE_PATTERN.test(cleanSiteName(node.name))) {
      home = node;
    }
    for (const child of node.children ?? []) walk(child);
  };
  for (const root of roots) walk(root);
  let currentRoots = roots;
  let target: RawSiteNode;
  if (home !== null) {
    target = home;
  } else if (currentRoots.length === 1) {
    target = currentRoots[0];
  } else {
    const synthetic: RawSiteNode = { name: "Home", children: currentRoots };
    currentRoots = [synthetic];
    target = synthetic;
  }
  for (const name of uiNames) {
    const cleaned = cleanSiteName(name);
    if (!cleaned) continue;
    const key = normalizeNameKey(cleaned);
    if (existing.has(key)) continue;
    existing.add(key);
    if (!target.children) target.children = [];
    target.children.push({ name: cleaned, children: [] });
  }
  return currentRoots;
}

const NAV_ARROW_RE = /\$\s*\\rightarrow\s*\$|→|-->|->/;

function stripTrailingTargetParens(text: string): string {
  let s = text.trim();
  for (let i = 0; i < 3; i += 1) {
    const next = s.replace(/\s*\(\s*[^()]*\)\s*$/, "").trim();
    if (next === s) break;
    s = next;
  }
  return s;
}

function stripNavBullet(text: string): string {
  return text
    .trim()
    .replace(/^[-*+]\s+/, "")
    .replace(/^\d+[.)]\s+/, "")
    .trim();
}

function navSectionLineIndexes(lines: string[], sections: LineSection[]): number[] {
  const indexes: number[] = [];
  for (const section of sections) {
    for (let i = section.start; i < section.end; i += 1) indexes.push(i);
  }
  return indexes;
}

function parseNestedBulletNav(lines: string[], sections: LineSection[]): RawSiteNode[] {
  const roots: RawSiteNode[] = [];
  const stack: TreeFrame[] = [];
  const seen = new Set<string>();
  for (const index of navSectionLineIndexes(lines, sections)) {
    const rawLine = lines[index] ?? "";
    if (/^\s*```/.test(rawLine)) continue;
    const match = /^([ \t]*)[-*+]\s+(.*\S)\s*$/.exec(rawLine);
    if (!match) continue;
    const content = match[2].trim();
    if (NAV_ARROW_RE.test(content)) continue;
    if (/^`[^`]+`\s*\(/.test(content)) continue;
    const indent = match[1].replace(/\t/g, "    ").length;
    const name = cleanSiteName(content);
    if (!name) continue;
    while (stack.length > 0 && stack[stack.length - 1].col >= indent) stack.pop();
    const key = normalizeNameKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    let parent: RawSiteNode | null = null;
    for (let i = stack.length - 1; i >= 0; i -= 1) {
      if (stack[i].node) {
        parent = stack[i].node;
        break;
      }
    }
    const node: RawSiteNode = { name, children: [] };
    if (parent) {
      if (!parent.children) parent.children = [];
      parent.children.push(node);
    } else {
      roots.push(node);
    }
    stack.push({ col: indent, node });
  }
  return roots;
}

function parseWorkflowNavStrategyB(lines: string[], sections: LineSection[]): RawSiteNode[] {
  const roots: RawSiteNode[] = [];
  const routeEntries: { alias: string; node: RawSiteNode }[] = [];
  const aliasMap = new Map<string, RawSiteNode>();
  const byName = new Map<string, RawSiteNode>();
  const indexes = navSectionLineIndexes(lines, sections);

  for (const index of indexes) {
    const trimmed = (lines[index] ?? "").trim();
    if (!trimmed) continue;
    const routeMatch = /^[-*+]\s+`([^`]+)`\s*\((.*)\)\s*$/.exec(trimmed);
    if (!routeMatch) continue;
    const route = routeMatch[1].trim();
    if (route.endsWith("/")) continue;
    const segments = route.split("/").map((part) => part.trim()).filter(Boolean);
    const alias = (segments[segments.length - 1] ?? "").toLowerCase();
    const name = cleanSiteName(routeMatch[2]);
    if (!alias || !name) continue;
    if (aliasMap.has(alias)) continue;
    const existing = byName.get(normalizeNameKey(name));
    if (existing) {
      aliasMap.set(alias, existing);
      continue;
    }
    const node: RawSiteNode = { name, children: [] };
    routeEntries.push({ alias, node });
    aliasMap.set(alias, node);
    byName.set(normalizeNameKey(name), node);
  }

  if (routeEntries.length > 0) {
    const rootEntry =
      routeEntries.find(
        (entry) => entry.alias === "dashboard" || /^home$/i.test(entry.node.name),
      ) ?? null;
    if (rootEntry) {
      const rootNode = rootEntry.node;
      for (const entry of routeEntries) {
        if (entry === rootEntry) continue;
        if (!rootNode.children) rootNode.children = [];
        rootNode.children.push(entry.node);
      }
      roots.push(rootNode);
    } else {
      const synthetic: RawSiteNode = {
        name: "Home",
        children: routeEntries.map((entry) => entry.node),
      };
      roots.push(synthetic);
      byName.set(normalizeNameKey("Home"), synthetic);
    }
  }

  for (const index of indexes) {
    const rawLine = lines[index] ?? "";
    const trimmed = rawLine.trim();
    if (!trimmed || /^#{1,6}\s/.test(trimmed) || /^```/.test(trimmed)) continue;
    const arrow = NAV_ARROW_RE.exec(rawLine);
    if (!arrow) continue;
    const sourceName = cleanSiteName(stripNavBullet(rawLine.slice(0, arrow.index)));
    if (!sourceName) continue;
    const targetPart = stripTrailingTargetParens(
      rawLine.slice(arrow.index + arrow[0].length),
    );
    if (!targetPart) continue;
    const backtickMatch = /^`([^`]+)`$/.exec(targetPart);
    const targetLookup = (
      backtickMatch ? backtickMatch[1].trim() : cleanSiteName(targetPart)
    ).toLowerCase();
    const targetName = cleanSiteName(backtickMatch ? backtickMatch[1] : targetPart);
    if (!targetName) continue;

    if (aliasMap.has(targetLookup)) continue;
    if (byName.has(normalizeNameKey(targetName))) continue;

    let sourceNode = aliasMap.get(sourceName.toLowerCase()) ?? null;
    if (!sourceNode) sourceNode = byName.get(normalizeNameKey(sourceName)) ?? null;
    if (!sourceNode) {
      if (routeEntries.length === 0) {
        const created: RawSiteNode = { name: sourceName, children: [] };
        roots.push(created);
        byName.set(normalizeNameKey(sourceName), created);
        sourceNode = created;
      } else if (roots.length > 0) {
        sourceNode = roots[0];
      } else {
        continue;
      }
    }

    const node: RawSiteNode = { name: targetName, children: [] };
    if (!sourceNode.children) sourceNode.children = [];
    sourceNode.children.push(node);
    byName.set(normalizeNameKey(targetName), node);
  }

  if (roots.length === 0) return parseNestedBulletNav(lines, sections);
  return roots;
}

export function buildSiteMap(input: {
  workflow?: string | null;
  ui?: string | null;
  title: string;
  features?: string[];
}): SiteMapResult {
  const workflowText = input.workflow ?? "";
  const uiText = input.ui ?? "";
  const hasWorkflow = workflowText.trim().length > 0;
  const hasUi = uiText.trim().length > 0;

  const workflowLines = hasWorkflow ? workflowText.split(/\r?\n/) : [];
  const navSections = hasWorkflow ? extractNavSections(workflowLines) : [];
  let workflowRoots: RawSiteNode[] = [];
  let workflowUsedStrategyB = false;
  if (navSections.length > 0) {
    const inventory = parseScreenInventoryTable(workflowLines);
    const blocks = collectTreeBlocks(workflowLines, navSections);
    workflowRoots = parseAsciiTreeBlocks(blocks, inventory);
    if (workflowRoots.length === 0) {
      workflowRoots = parseWorkflowNavStrategyB(workflowLines, navSections);
      if (workflowRoots.length > 0) workflowUsedStrategyB = true;
    }
  }
  const uiNames = hasUi ? parseUiScreenHeadings(uiText.split(/\r?\n/)) : [];

  let raw: RawSiteNode | null = null;
  if (workflowRoots.length > 0) {
    const mergedRoots = workflowUsedStrategyB
      ? workflowRoots
      : mergeUiHeadingsIntoTree(workflowRoots, uiNames);
    raw = mergedRoots.length === 1 ? mergedRoots[0] : { name: "Home", children: mergedRoots };
  } else if (uiNames.length > 0) {
    raw = { name: "Home", children: uiNames.map((name) => ({ name })) };
  }

  if (raw) {
    const finalized = finalizeSiteTree(raw);
    return { ...finalized, source: "docs", hasWorkflow, hasUi };
  }

  const featureNames = parseFeatureNames(input.features);
  if (featureNames.length > 0) {
    const raw: RawSiteNode = {
      name: "Home",
      children: featureNames.map((name) => ({ name })),
    };
    const finalized = finalizeSiteTree(raw);
    return { ...finalized, source: "features", hasWorkflow, hasUi };
  }

  return {
    tree: null,
    source: "empty",
    nodeCount: 0,
    totalNodeCount: 0,
    truncated: false,
    depthCapped: false,
    hasWorkflow,
    hasUi,
  };
}

function sourceDescription(result: SiteMapResult): string {
  if (result.source === "docs") {
    if (result.hasWorkflow && result.hasUi) return "Built from the WORKFLOW and UI documents.";
    if (!result.hasWorkflow && result.hasUi) {
      return "Built from the UI document only (WORKFLOW not generated yet).";
    }
    if (result.hasWorkflow && !result.hasUi) return "Built from the WORKFLOW document only.";
    return "No screen structure found in the WORKFLOW or UI documents.";
  }
  if (result.source === "features") {
    return "Built from the idea's feature list — generate WORKFLOW and UI docs for the real map.";
  }
  return "No screens or features yet — generate the WORKFLOW document first.";
}

function collectTreeLines(node: SiteNode, depth: number, out: string[]): void {
  out.push(`${"  ".repeat(depth)}- ${node.name}`);
  for (const child of node.children) collectTreeLines(child, depth + 1, out);
}

function escapeMermaidLabel(name: string): string {
  return name.replace(/"/g, "'");
}

function buildMermaidLines(tree: SiteNode): string[] {
  const lines: string[] = ["flowchart TD"];
  let counter = 0;
  const walk = (node: SiteNode, parent: { id: string; label: string } | null): void => {
    const id = `n${++counter}`;
    const label = escapeMermaidLabel(node.name);
    if (parent) {
      lines.push(`  ${parent.id}["${parent.label}"] --> ${id}["${label}"]`);
    } else if (node.children.length === 0) {
      lines.push(`  ${id}["${label}"]`);
    }
    for (const child of node.children) walk(child, { id, label });
  };
  walk(tree, null);
  return lines;
}

export function renderSiteMapMarkdown(result: SiteMapResult, opts: { ideaTitle: string }): string {
  const lines: string[] = [];
  lines.push(`# Site Map — ${opts.ideaTitle}`);
  lines.push("");
  lines.push(sourceDescription(result));
  if (result.truncated) lines.push(`Showing the first ${SITE_MAP_MAX_NODES} screens.`);
  if (result.depthCapped) lines.push(`Depth capped at ${SITE_MAP_MAX_DEPTH} levels.`);
  if (!result.tree) return `${lines.join("\n")}\n`;

  const treeLines: string[] = [];
  collectTreeLines(result.tree, 0, treeLines);
  lines.push(
    "",
    "## Screen Tree",
    "",
    ...treeLines,
    "",
    "## Flowchart",
    "",
    "```mermaid",
    ...buildMermaidLines(result.tree),
    "```",
  );
  return `${lines.join("\n")}\n`;
}