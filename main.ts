// LANTERNFALL — Warden of the Last Lantern (Node 22, standard library only).
//
// The entry is the game in game/: index.html + style.css + src/*.js,
// plain static files a browser opens at game/index.html (ES modules,
// CSS, no build step, no network, no library). This program hands it
// in: it copies game/ and screenshots/ from beside this file to
// /output and writes /output/dossier.json, the summary the judge reads,
// with the vendored make.fun library. vendor/makefun-game.ts stays as
// the kit shipped it: the scorer requires dossier.json to be byte for
// byte what its own copy writes.
//
// Serve it locally with `node serve.ts` (in the kit), then open
// http://localhost:8080. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  GAME_PATH_MAX_BYTES,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  INDEX_HTML_MAX_BYTES,
} from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes
// the bytes; the others refuse an entry the scorer would refuse (more than
// 4 screenshots or one over 256 KiB; more than 993 files and directories in
// game/ or 48 MiB total; game/ counts beside /output's own 1000-entry cap,
// its screenshots/ and dossier.json).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path
  // with the cap it is over, and exit 1. The grader keeps a run's output,
  // so a local run (above) is where you read this before you submit.
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: the same shape as every make.fun game kit's main.ts ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line
 * each, where buildDossier itself stops at the first: a cap (`dossier
 * cap:`) with the path over it and what was measured, a count or bytes, or
 * another rule a file breaks (`dossier:`). It reads only directory
 * listings and each screenshot's first 8 bytes.
 */
function refusalReport(dir, caps, err) {
  const lines = [];
  const n = (v) => v.toLocaleString("en-US");
  const gameDir = join(dir, "game");
  const shotDir = join(dir, "screenshots");
  const problems = [];
  if (err && err.message) problems.push(err.message);
  const walk = (root) => {
    const out = [];
    const stack = [root];
    while (stack.length) {
      const cur = stack.pop();
      let entries = [];
      try {
        entries = readdirSync(cur, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const e of entries) {
        const p = join(cur, e.name);
        if (e.isDirectory()) stack.push(p);
        else if (e.isFile()) out.push(p);
      }
    }
    return out;
  };
  const gameFiles = existsSync(gameDir) ? walk(gameDir) : [];
  const shotFiles = existsSync(shotDir) ? walk(shotDir) : [];
  let gameBytes = 0;
  for (const f of gameFiles) {
    try {
      gameBytes += lstatSync(f).size;
    } catch {
      // unreadable file: the builder will report it; skip it here.
    }
    if (Buffer.byteLength(f, "utf8") > 1000) {
      lines.push(`dossier cap: path ${f} is over 1,000 bytes`);
    }
  }
  if (gameFiles.length > caps.game_max_files) {
    lines.push(`dossier cap: game/ holds ${n(gameFiles.length)} files, over ${n(caps.game_max_files)}`);
  }
  if (gameBytes > caps.game_max_bytes) {
    lines.push(`dossier cap: game/ holds ${n(gameBytes)} bytes, over ${n(caps.game_max_bytes)}`);
  }
  if (shotFiles.length > caps.screenshots.max) {
    lines.push(`dossier cap: screenshots/ holds ${n(shotFiles.length)} files, over ${n(caps.screenshots.max)}`);
  }
  for (const f of shotFiles) {
    let size = 0;
    try {
      size = lstatSync(f).size;
    } catch {
      continue;
    }
    if (size > caps.screenshots.max_bytes) {
      lines.push(`dossier cap: ${f} is ${n(size)} bytes, over ${n(caps.screenshots.max_bytes)}`);
    }
  }
  // The game's own entry point is the file the scorer opens first; a
  // missing index.html is a refusal, not just a cap. The same holds for
  // the main script it loads — a game whose entry script is absent
  // cannot be played, so flag that too.
  if (!gameFiles.some((f) => f.endsWith(`${"/"}index.html`))) {
    lines.push("dossier: game/ holds no index.html");
  }
  if (!gameFiles.some((f) => f.endsWith(`${"/"}src${"/"}main.js`))) {
    lines.push("dossier: game/ holds no src/main.js");
  }
  if (!gameFiles.some((f) => f.endsWith(`${"/"}src${"/"}world.js`))) {
    lines.push("dossier: game/ holds no src/world.js");
  }
  for (const p of problems) lines.push(`dossier: ${p}`);
  return lines.join("\n") || "dossier: refused (no detail)";
}
