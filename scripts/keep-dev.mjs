#!/usr/bin/env node
/**
 * Keep `next dev` alive.
 *
 * The dev server has been dying on crashes and mid-request restarts, leaving
 * the app unreachable until someone notices. This wrapper spawns it and
 * restarts it two seconds after it exits.
 *
 * It cannot survive a full machine reboot by itself — after a reboot start it
 * again with `npm run dev:keep` (or put that in a Startup shortcut).
 */

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const nextBin = resolve(root, "node_modules", "next", "dist", "bin", "next");

if (!existsSync(nextBin)) {
  console.error(`[keep-dev] next not found at ${nextBin} — run npm install first.`);
  process.exit(1);
}

let current = null;
let stopping = false;

function stop() {
  stopping = true;
  try {
    current?.kill();
  } catch {
    /* already gone */
  }
  process.exit(0);
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);

function start() {
  if (stopping) return;
  const startedAt = Date.now();
  current = spawn(process.execPath, [nextBin, "dev"], {
    cwd: root,
    stdio: "inherit",
    env: process.env,
  });

  current.on("exit", (code, signal) => {
    current = null;
    if (stopping) return;
    const alive = Math.round((Date.now() - startedAt) / 1000);
    console.log(`[keep-dev] next dev exited (code ${code ?? "?"}, signal ${signal ?? "-"}) after ${alive}s — restarting in 2s`);
    setTimeout(start, 2000);
  });

  current.on("error", (err) => {
    console.error("[keep-dev] failed to spawn next dev:", err.message);
    current = null;
    setTimeout(start, 5000);
  });
}

console.log("[keep-dev] starting next dev under a watchdog");
start();
