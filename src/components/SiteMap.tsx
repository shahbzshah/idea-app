"use client";

import { useMemo, useState } from "react";
import {
  SITE_MAP_MAX_DEPTH,
  SITE_MAP_MAX_NODES,
  type SiteMapResult,
  type SiteNode,
  type SiteNodeType,
} from "@/lib/sitemap";

const CARD_W = 184;
const CARD_H = 80;
const COL_GAP = 28;
const ROW_GAP = 56;
const MAP_PAD = 24;
const CORNER_RADIUS = 6;
const MIN_SCALE = 0.6;
const MAX_SCALE = 1.4;
const SCALE_STEP = 0.1;

type TypeMeta = {
  label: string;
  icon: string;
  token: string;
};

const TYPE_META: Record<SiteNodeType, TypeMeta> = {
  main: { label: "Main", icon: "dashboard", token: "--primary" },
  auth: { label: "Auth", icon: "lock", token: "--score-medium" },
  commerce: { label: "Commerce", icon: "shopping_cart", token: "--score-high" },
  content: { label: "Content", icon: "article", token: "--primary" },
  settings: { label: "Settings", icon: "settings", token: "--muted-foreground" },
  admin: { label: "Admin", icon: "admin_panel_settings", token: "--score-low" },
  detail: { label: "Detail", icon: "description", token: "--muted-foreground" },
  other: { label: "Screen", icon: "web", token: "--muted-foreground" },
};

const TYPE_ORDER: SiteNodeType[] = [
  "main",
  "auth",
  "commerce",
  "content",
  "settings",
  "admin",
  "detail",
  "other",
];

type LaidOutNode = {
  node: SiteNode;
  x: number;
  y: number;
  depth: number;
  parentId: string | null;
  path: SiteNode[];
};

type LaidOutEdge = {
  from: LaidOutNode;
  to: LaidOutNode;
};

type SiteLayout = {
  root: LaidOutNode;
  nodes: LaidOutNode[];
  edges: LaidOutEdge[];
  byId: Map<string, LaidOutNode>;
  width: number;
  height: number;
};

type TreeSlot = {
  x: number;
  y: number;
  depth: number;
  parentId: string | null;
  path: SiteNode[];
};

function layoutSiteTree(root: SiteNode): SiteLayout {
  const slots = new Map<string, TreeSlot>();
  let nextLeafSlot = 0;
  let maxDepth = 0;

  const place = (
    node: SiteNode,
    depth: number,
    parentId: string | null,
    path: SiteNode[]
  ): number => {
    const nextPath = [...path, node];
    const y = MAP_PAD + depth * (CARD_H + ROW_GAP);
    let x: number;
    if (node.children.length === 0) {
      x = MAP_PAD + nextLeafSlot * (CARD_W + COL_GAP);
      nextLeafSlot += 1;
    } else {
      const childCenters: number[] = [];
      for (const child of node.children) {
        const childX = place(child, depth + 1, node.id, nextPath);
        childCenters.push(childX + CARD_W / 2);
      }
      const left = Math.min(...childCenters);
      const right = Math.max(...childCenters);
      x = (left + right) / 2 - CARD_W / 2;
    }
    slots.set(node.id, { x, y, depth, parentId, path: nextPath });
    maxDepth = Math.max(maxDepth, depth);
    return x;
  };

  place(root, 0, null, []);

  const nodes: LaidOutNode[] = [];
  const edges: LaidOutEdge[] = [];
  const byId = new Map<string, LaidOutNode>();

  const collect = (node: SiteNode, parent: LaidOutNode | null): void => {
    const slot = slots.get(node.id);
    if (!slot) return;
    const laid: LaidOutNode = {
      node,
      x: slot.x,
      y: slot.y,
      depth: slot.depth,
      parentId: slot.parentId,
      path: slot.path,
    };
    nodes.push(laid);
    byId.set(node.id, laid);
    if (parent) edges.push({ from: parent, to: laid });
    for (const child of node.children) collect(child, laid);
  };
  collect(root, null);

  const rootLayout = byId.get(root.id);
  if (!rootLayout) {
    const fallback: LaidOutNode = {
      node: root,
      x: MAP_PAD,
      y: MAP_PAD,
      depth: 0,
      parentId: null,
      path: [root],
    };
    return {
      root: fallback,
      nodes: [fallback],
      edges: [],
      byId,
      width: MAP_PAD * 2 + CARD_W,
      height: MAP_PAD * 2 + CARD_H,
    };
  }

  let maxRight = 0;
  for (const item of nodes) maxRight = Math.max(maxRight, item.x + CARD_W);
  const width = Math.ceil(maxRight + MAP_PAD);
  const height = Math.ceil(
    MAP_PAD + (maxDepth + 1) * CARD_H + maxDepth * ROW_GAP + MAP_PAD
  );

  return { root: rootLayout, nodes, edges, byId, width, height };
}

function connectorPath(edge: LaidOutEdge): string {
  const x1 = edge.from.x + CARD_W / 2;
  const y1 = edge.from.y + CARD_H;
  const x2 = edge.to.x + CARD_W / 2;
  const y2 = edge.to.y;
  const midY = y1 + ROW_GAP / 2;
  const dx = x2 - x1;
  if (Math.abs(dx) < 1) return `M ${x1} ${y1} V ${y2}`;
  const radius = Math.min(CORNER_RADIUS, Math.abs(dx) / 2, ROW_GAP / 2);
  const dir = dx > 0 ? 1 : -1;
  return [
    `M ${x1} ${y1}`,
    `V ${midY - radius}`,
    `Q ${x1} ${midY} ${x1 + dir * radius} ${midY}`,
    `H ${x2 - dir * radius}`,
    `Q ${x2} ${midY} ${x2} ${midY + radius}`,
    `V ${y2}`,
  ].join(" ");
}

export default function SiteMap({ result }: { result: SiteMapResult }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scale, setScale] = useState(1);

  const layout = useMemo(
    () => (result.tree ? layoutSiteTree(result.tree) : null),
    [result.tree]
  );

  const selected = layout
    ? selectedId
      ? layout.byId.get(selectedId) ?? layout.root
      : layout.root
    : null;

  const selectedPathIds = useMemo(() => {
    if (!selected) return new Set<string>();
    return new Set(selected.path.map((node) => node.id));
  }, [selected]);

  const presentTypes = useMemo(() => {
    if (!layout) return [] as SiteNodeType[];
    const present = new Set<SiteNodeType>();
    for (const item of layout.nodes) present.add(item.node.type);
    return TYPE_ORDER.filter((type) => present.has(type));
  }, [layout]);

  const notices: string[] = [];
  if (result.source === "features") {
    notices.push(
      "Built from the feature list — generate the WORKFLOW and UI docs for the real screen map."
    );
  }
  if (result.truncated) {
    notices.push(`Showing the first ${SITE_MAP_MAX_NODES} screens.`);
  }
  if (result.depthCapped) {
    notices.push(`Depth capped at ${SITE_MAP_MAX_DEPTH} levels.`);
  }

  function changeScale(delta: number) {
    setScale((prev) => {
      const next = Math.round((prev + delta) * 10) / 10;
      return Math.min(MAX_SCALE, Math.max(MIN_SCALE, next));
    });
  }

  return (
    <div className="space-y-4">
      {notices.length > 0 && (
        <div
          role="status"
          className="space-y-1.5 rounded-[var(--radius)] border border-border bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground sm:px-4"
        >
          {notices.map((notice) => (
            <p key={notice} className="flex items-start gap-1.5">
              <span
                className="material-symbols mt-px shrink-0 text-[16px] text-score-medium"
                aria-hidden="true"
              >
                info
              </span>
              <span>{notice}</span>
            </p>
          ))}
        </div>
      )}

      {!layout || !selected ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius)] border border-dashed border-border bg-muted/30 px-5 py-10 text-center">
          <span
            className="material-symbols text-[28px] text-muted-foreground"
            aria-hidden="true"
          >
            account_tree
          </span>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
            Generate the WORKFLOW and UI docs to see this project&apos;s site
            map.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              <h3 className="font-serif text-lg font-medium leading-tight text-foreground">
                Site Map
              </h3>
              <span className="font-mono text-[11px] text-muted-foreground">
                {result.nodeCount} screen{result.nodeCount === 1 ? "" : "s"}
                {result.totalNodeCount > result.nodeCount
                  ? ` of ${result.totalNodeCount}`
                  : ""}
              </span>
            </div>
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Zoom controls"
            >
              <button
                type="button"
                onClick={() => changeScale(-SCALE_STEP)}
                disabled={scale <= MIN_SCALE + 0.001}
                aria-label="Zoom out"
                title="Zoom out"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius)] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span
                  className="material-symbols text-[18px]"
                  aria-hidden="true"
                >
                  zoom_out
                </span>
              </button>
              <span className="w-11 text-center font-mono text-[11px] text-muted-foreground">
                {Math.round(scale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => changeScale(SCALE_STEP)}
                disabled={scale >= MAX_SCALE - 0.001}
                aria-label="Zoom in"
                title="Zoom in"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius)] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span
                  className="material-symbols text-[18px]"
                  aria-hidden="true"
                >
                  zoom_in
                </span>
              </button>
              <button
                type="button"
                onClick={() => setScale(1)}
                aria-label="Fit map to view (reset zoom)"
                title="Reset zoom to 100%"
                className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius)] border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <span
                  className="material-symbols text-[17px]"
                  aria-hidden="true"
                >
                  fit_screen
                </span>
                <span>Fit</span>
              </button>
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-x-3 gap-y-1.5"
            role="group"
            aria-label="Screen type legend"
          >
            {presentTypes.map((type) => {
              const meta = TYPE_META[type];
              return (
                <span key={type} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: `var(${meta.token})` }}
                    aria-hidden="true"
                  />
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                    {meta.label}
                  </span>
                </span>
              );
            })}
          </div>

          <div
            className="relative overflow-auto overscroll-contain rounded-[var(--radius)] border border-border bg-muted/30"
            style={{ maxHeight: "min(560px, 60vh)" }}
            role="region"
            aria-label="Site map canvas"
            tabIndex={0}
          >
            <div
              className="relative mx-auto"
              style={{
                width: Math.ceil(layout.width * scale),
                height: Math.ceil(layout.height * scale),
              }}
            >
              <div
                className="relative origin-top-left"
                style={{
                  width: layout.width,
                  height: layout.height,
                  transform: `scale(${scale})`,
                }}
              >
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-visible"
                  width={layout.width}
                  height={layout.height}
                  viewBox={`0 0 ${layout.width} ${layout.height}`}
                >
                  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                    {layout.edges.map((edge) => {
                      const active = selectedPathIds.has(edge.to.node.id);
                      return (
                        <path
                          key={`${edge.from.node.id}-${edge.to.node.id}`}
                          d={connectorPath(edge)}
                          stroke={
                            active ? "var(--primary)" : "var(--muted-foreground)"
                          }
                          strokeOpacity={active ? 0.85 : 0.35}
                          strokeWidth={active ? 1.75 : 1.25}
                        />
                      );
                    })}
                  </g>
                </svg>

                {layout.nodes.map((item) => {
                  const meta = TYPE_META[item.node.type];
                  const isSelected = selected.node.id === item.node.id;
                  return (
                    <button
                      key={item.node.id}
                      type="button"
                      aria-pressed={isSelected}
                      title={item.node.name}
                      onClick={() => setSelectedId(item.node.id)}
                      className={`absolute flex flex-col justify-center rounded-[var(--radius)] border bg-card px-2.5 pl-3.5 text-left transition-colors ${
                        isSelected
                          ? "border-ring ring-2 ring-ring ring-offset-2 ring-offset-background"
                          : "border-border hover:border-primary/50 hover:bg-muted/40"
                      }`}
                      style={{
                        left: item.x,
                        top: item.y,
                        width: CARD_W,
                        height: CARD_H,
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 w-[3px] rounded-l-[var(--radius)]"
                        style={{ backgroundColor: `var(${meta.token})` }}
                      />
                      <span className="flex items-center gap-1.5">
                        <span
                          className="material-symbols shrink-0 text-[16px]"
                          style={{ color: `var(${meta.token})` }}
                          aria-hidden="true"
                        >
                          {meta.icon}
                        </span>
                        <span className="truncate font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                          {meta.label}
                        </span>
                      </span>
                      <span className="mt-1 line-clamp-2 break-words text-[13px] font-medium leading-[1.3] text-foreground">
                        {item.node.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div
            className="rounded-[var(--radius)] border border-border bg-card/60 px-3 py-2.5 sm:px-4"
            aria-live="polite"
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <span className="label-caps text-muted-foreground">Selected</span>
              <span className="inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-foreground">
                <span
                  className="material-symbols shrink-0 text-[16px]"
                  style={{
                    color: `var(${TYPE_META[selected.node.type].token})`,
                  }}
                  aria-hidden="true"
                >
                  {TYPE_META[selected.node.type].icon}
                </span>
                <span className="break-words">{selected.node.name}</span>
              </span>
              <span className="pill border border-border bg-muted text-muted-foreground">
                {TYPE_META[selected.node.type].label}
              </span>
            </div>
            <p className="mt-1.5 break-words font-mono text-[11px] leading-relaxed text-muted-foreground">
              {selected.path.map((node) => node.name).join(" / ")}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
