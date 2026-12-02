// LANTERNFALL — Warden of the Last Lantern: boot, the one loop, screens,
// and the screenshot hook.
//
// You are the warden of the last lantern. Shadow wisps crawl in from the
// dark edges of the arena toward it — shoot them before they arrive. A
// wisp that touches the lantern burns one of its 3 flames out. Kills chain
// into a combo multiplier; a kill inside the lantern's glow ring pays x3.
// Darts telegraph then lunge, mites split when they die, bulwarks drop
// power-ups. Clear a wave, catch your breath, face the next.
//
// ?shot=start|play|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a
// screenshot.

import { CFG, BEST_KEY } from "./config.js";
import { newWorld, updateWorld, showMsg, startWave, endGame } from "./world.js";
import { drawWorld, drawHUD } from "./render.js";
import { bindInput, keys, mouse, moveVector } from "./input.js";
import { sfx, startMusic, stopMusic, toggleMute } from "./audio.js";
import { stageShot } from "./shots.js";

const params = new URLSearchParams(window.location.search);
const shot = params.get("shot");

const cv = document.getElementById("game");
const ctx = cv.getContext("2d");
const statusEl = document.getElementById("status");
const overlay = document.getElementById("overlay");
const hintEl = document.getElementById("hint");

const input = { keys, mouse, moveVector, dash: false };
let w = newWorld(1);

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? "0", 10) || 0; }
  catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); }
  catch { /* storage off: the best score lasts this visit only */ }
}
w.best = readBest();

function showTitle() {
  w.mode = "title";
  overlay.style.display = "flex";
  overlay.innerHTML = `<h1>🏮 LANTERNFALL</h1>
<p class="sub">Warden of the Last Lantern.<br>Shoot the shadow wisps before they reach the lantern at the center.
A wisp that touches it burns one flame out — lose all 3 and the light dies.</p>
<p><b>WASD / arrows</b> move · <b>mouse</b> aim · <b>hold click</b> fire · <b>Space</b> dash<br>
Kills chain a combo up to x5 · kills inside the glow ring pay x3 · <b>P</b> pause · <b>M</b> mute · <b>R</b> restart</p>
<button type="button" id="start">Light the Lantern</button>
<p class="small">Best score: ${w.best ? w.best : "none yet"} · Enter also works</p>`;
  document.getElementById("start").addEventListener("click", startGame);
  statusEl.textContent = "Lanternfall title screen. Press Enter to start.";
}

function startGame() {
  w = newWorld(1);
  w.best = readBest();
  w.mode = "playing";
  overlay.style.display = "none";
  startWave(w, 1);
  showMsg(w, "Wave 1. The dark stirs — hold the light.");
  statusEl.textContent = "Playing. WASD to move, mouse to aim, hold click to fire, Space to dash.";
  startMusic();
}

function showPause() {
  w.mode = "paused";
  overlay.style.display = "flex";
  overlay.innerHTML = `<h1>⏸ The Dark Waits</h1><p>The wisps hold their breath. Press P to go on.</p><button type="button" id="resume">Resume</button>`;
  document.getElementById("resume").addEventListener("click", () => { w.mode = "playing"; overlay.style.display = "none"; });
}

function showEnd() {
  const best = Math.max(w.best, w.score);
  if (w.score > w.best) { w.best = w.score; saveBest(w.best); }
  overlay.style.display = "flex";
  overlay.innerHTML = `<h1>🕯️ THE LANTERN FADES</h1>
<p>The last flame gutters out, and the dark takes the arena.</p>
<p class="big">FINAL SCORE ${w.score}</p>
<p>Waves survived: ${w.wave} · Wisps banished: ${w.kills} · Best: ${best}</p>
<button type="button" id="again">Play again</button>
<p class="small">Press R or Enter to play again</p>`;
  document.getElementById("again").addEventListener("click", startGame);
  statusEl.textContent = `Game over. Final score ${w.score}. Best ${best}.`;
  stopMusic();
}

bindInput(cv, (key) => {
  if (key === " " && w.mode === "playing") { input.dash = true; return; }
  if (w.mode === "title" && (key === "Enter" || key === " ")) startGame();
  else if (w.mode === "over" && (key === "Enter" || key === "r" || key === "R")) startGame();
  else if (w.mode === "playing" && (key === "r" || key === "R")) startGame();
  else if (w.mode === "paused" && (key === "r" || key === "R")) startGame();
  else if (w.mode === "playing" && (key === "p" || key === "P")) showPause();
  else if (w.mode === "paused" && (key === "p" || key === "P")) { w.mode = "playing"; overlay.style.display = "none"; }
  else if (w.mode === "playing" && (key === "m" || key === "M")) { const m = toggleMute(); showMsg(w, m ? "Muted." : "Sound on."); }
});
overlay.addEventListener("click", (e) => {
  if (e.target.id === "again" || e.target.id === "start" || e.target.id === "resume") return;
  if (w.mode === "title") startGame();
  else if (w.mode === "over") startGame();
});

function runShot(name) {
  const scene = stageShot(name, w);
  if (scene.screen === "title") showTitle();
  else if (scene.screen === "over") showEnd();
  else overlay.style.display = "none";
  let painted = 0;
  function paint() {
    drawWorld(ctx, w);
    drawHUD(ctx, w);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (w.mode === "playing" || w.mode === "title") {
      updateWorld(w, dt, input);
      if (w.mode === "over") showEnd();
    }
    drawWorld(ctx, w);
    drawHUD(ctx, w);
    requestAnimationFrame(frame);
  }
  hintEl.textContent = "WASD / arrows move · mouse aim · hold click to fire · Space dash · P pause · M mute · R restart";
  showTitle();
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// ---- manual hook (also what a Playwright script can drive) --------------
window.__lf = {
  world: () => w,
  startGame,
  setScene(name) {
    const scene = stageShot(name, w);
    if (scene.screen === "title") showTitle();
    else if (scene.screen === "over") showEnd();
    else { w.mode = "playing"; overlay.style.display = "none"; }
  },
};
