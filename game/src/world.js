// World: the lantern, the warden, and the shadow wisps.
//
// One lantern burns at the center of a dark arena. Wisps crawl in from
// the edges toward it; shoot them before they arrive. A wisp that touches
// the lantern burns one of its 3 flames out — that is the only way to
// lose. Kills chain into a combo multiplier (x1-x5) when they land within
// 2 s of each other, and a kill inside the lantern's glow ring pays x3:
// the scoring pays for risk, not for hiding at the edge.
//
// Enemies each have states: a wisp drifts and wobbles; a dart locks on,
// telegraphs 0.5 s, then lunges; a mite splits into two fast mites when
// it dies; a bulwark lumbers in with 3 HP and always drops a power-up.
// Waves unlock types progressively and grow denser and faster.

import { CFG, PAL } from "./config.js";
import { rand, clamp, dist, TAU } from "./random.js";
import { sfx } from "./audio.js";

const WAVE_NAMES = [
  "", "THE DARK STIRS", "THE DARK THICKENS", "TEETH IN THE MIST",
  "THE HOLLOW MARCH", "NO DAWN IN SIGHT", "THE LONG NIGHT",
];

export function newWorld(seed = 1) {
  const w = {
    mode: "title", // title | playing | paused | over
    time: 0,
    seed,
    score: 0,
    best: 0,
    kills: 0,
    wave: 1,
    flames: CFG.FLAMES,
    combo: 1, // current multiplier x1-x5
    comboChain: 0,
    comboT: 0, // seconds left in the chain window
    player: { x: CFG.CX, y: CFG.CY + 130, aim: -Math.PI / 2, dashT: 0, dashCd: 0, dashX: 0, dashY: 0 },
    enemies: [], // {kind,x,y,hp,r,state,t,tx,ty,wob,split}
    bolts: [], // {x,y,vx,vy,hit:Set}
    drops: [], // {x,y,kind,t}
    power: null, // {kind,t} active power-up
    frostT: 0,
    particles: [],
    floats: [], // {x,y,text,life,color}
    spawnQueue: [],
    spawnT: 0,
    breather: 0, // seconds between waves
    banner: "",
    bannerT: 0,
    fireT: 0,
    shake: 0,
    flash: 0,
    flicker: 0,
    msg: "",
    msgTimer: 0,
    cause: "",
    overT: 0,
  };
  return w;
}

export function showMsg(w, t) { w.msg = t; w.msgTimer = 3; }

export function burst(w, x, y, color, n, speed = 2.2) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const s = rand(0.4, 1) * speed;
    w.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(14, 30), color, r: rand(2, 4.5) });
  }
}

function floatText(w, x, y, text, color) {
  w.floats.push({ x, y, text, life: 45, color });
}

// ---- waves ---------------------------------------------------------------

function waveMix(n) {
  // Returns the spawn list for wave n, shuffled. Wisps always; darts from
  // wave 2, mites from 3, bulwarks from 4. Wave N sends 6 + 3N in total.
  const total = CFG.WAVE_BASE + CFG.WAVE_STEP * n;
  const list = [];
  const bulwarks = n >= 4 ? 1 + Math.floor(n / 3) : 0;
  const darts = n >= 2 ? Math.floor(total * 0.25) : 0;
  const mites = n >= 3 ? Math.floor(total * 0.2) : 0;
  for (let i = 0; i < bulwarks; i++) list.push("bulwark");
  for (let i = 0; i < darts; i++) list.push("dart");
  for (let i = 0; i < mites; i++) list.push("mite");
  while (list.length < total) list.push("wisp");
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function startWave(w, n) {
  w.wave = n;
  w.spawnQueue = waveMix(n);
  w.spawnT = 0.4;
  w.breather = 0;
  w.banner = `WAVE ${n}${WAVE_NAMES[Math.min(n, WAVE_NAMES.length - 1)] ? " — " + WAVE_NAMES[Math.min(n, WAVE_NAMES.length - 1)] : ""}`;
  w.bannerT = 2.6;
  if (n > 1) sfx.wave();
}

function spawnEnemy(w, kind) {
  // At the arena edge, on a random angle from the lantern.
  const a = rand(0, TAU);
  const r = Math.max(CFG.W / 2, CFG.H / 2) + 30;
  const x = clamp(CFG.CX + Math.cos(a) * r, 10, CFG.W - 10);
  const y = clamp(CFG.CY + Math.sin(a) * r, 10, CFG.H - 10);
  const e = {
    kind, x, y, hp: CFG.HP[kind], r: CFG.RADIUS[kind],
    state: kind === "dart" ? "stalk" : "drift",
    t: rand(0, 0.5), wob: rand(0, TAU),
    tx: 0, ty: 0, // dart lunge target
    split: kind === "mite",
  };
  w.enemies.push(e);
}

// ---- power-ups ------------------------------------------------------------

const DROP_TABLE = [
  ["spread", 0.30], ["pierce", 0.30], ["frost", 0.25], ["ember", 0.15],
];

function dropPowerup(w, x, y, forceKind = null) {
  if (w.drops.length > 0) return; // one on screen at a time
  let kind = forceKind;
  if (!kind) {
    let roll = Math.random();
    for (const [k, p] of DROP_TABLE) { if (roll < p) { kind = k; break; } roll -= p; }
    kind = kind || "spread";
  }
  w.drops.push({ x: clamp(x, 30, CFG.W - 30), y: clamp(y, 30, CFG.H - 30), kind, t: 12 });
}

function applyPowerup(w, kind) {
  if (kind === "ember") {
    if (w.flames < CFG.FLAMES) {
      w.flames += 1;
      showMsg(w, "Ember! A flame is rekindled.");
    } else {
      w.score += 50;
      floatText(w, w.player.x, w.player.y - 20, "+50", PAL.powerEmber);
      showMsg(w, "Ember! Flames already full — +50.");
    }
    return;
  }
  w.power = { kind, t: CFG.POWERUP_DURATION };
  if (kind === "frost") w.frostT = CFG.FROST_DURATION;
  const names = { spread: "Spread shot!", pierce: "Piercing bolts!", frost: "Frost — the dark slows!" };
  showMsg(w, names[kind] || kind);
  sfx.powerup();
}

// ---- scoring ---------------------------------------------------------------

function awardKill(w, e, near) {
  const base = CFG.SCORE[e.kind];
  const pts = base * w.combo * (near ? CFG.NEAR_MULT : 1);
  w.score += pts;
  w.kills += 1;
  // Chain the combo: a kill within the window raises the multiplier.
  if (w.comboT > 0) w.comboChain += 1;
  else w.comboChain = 1;
  w.combo = Math.min(CFG.COMBO_MAX, w.comboChain);
  w.comboT = CFG.COMBO_WINDOW;
  floatText(w, e.x, e.y - e.r - 6, (near ? "NEAR +" : "+") + pts, near ? "#fbbf24" : "#e9d5ff");
  if (near) sfx.nearKill(); else sfx.kill();
}

function killEnemy(w, e, idx, near) {
  awardKill(w, e, near);
  burst(w, e.x, e.y, e.kind === "bulwark" ? "#c084fc" : "#a78bfa", e.kind === "bulwark" ? 18 : 10);
  if (e.kind === "mite" && e.split) {
    // A mite splits into two fast mites on death — careless close kills are punished.
    for (let i = 0; i < 2; i++) {
      const a = rand(0, TAU);
      w.enemies.push({
        kind: "mite", x: e.x + Math.cos(a) * 8, y: e.y + Math.sin(a) * 8,
        hp: 1, r: CFG.RADIUS.mite, state: "drift", t: 0, wob: rand(0, TAU),
        tx: 0, ty: 0, split: false,
      });
    }
    sfx.split();
  }
  if (e.kind === "bulwark") dropPowerup(w, e.x, e.y);
  else if (e.kind === "wisp" && Math.random() < CFG.POWERUP_CHANCE_WISP) dropPowerup(w, e.x, e.y);
  w.enemies.splice(idx, 1);
}

// ---- the lantern takes a hit -----------------------------------------------

function lanternHit(w, e) {
  w.flames -= 1;
  w.shake = 0.5;
  w.flash = 0.35;
  w.combo = 1; w.comboChain = 0; w.comboT = 0;
  sfx.flame();
  burst(w, CFG.CX, CFG.CY, "#f97316", 26, 3.5);
  // The shockwave clears nearby wisps — the death reason is unmistakable.
  for (let i = w.enemies.length - 1; i >= 0; i--) {
    const o = w.enemies[i];
    if (o !== e && dist(o.x, o.y, CFG.CX, CFG.CY) < 170) {
      burst(w, o.x, o.y, "#a78bfa", 6);
      w.enemies.splice(i, 1);
    }
  }
  if (w.flames <= 0) {
    endGame(w, "the shadow wisps reached the lantern");
  } else {
    showMsg(w, `A wisp reached the lantern! ${w.flames} flame${w.flames === 1 ? "" : "s"} left.`);
  }
}

export function endGame(w, cause = "") {
  w.mode = "over";
  w.cause = cause;
  w.overT = 0;
  sfx.lose();
}

// ---- update -----------------------------------------------------------------

export function updateWorld(w, dt, input) {
  w.time += dt;
  w.flicker += dt;
  if (w.msgTimer > 0) w.msgTimer -= dt;
  if (w.bannerT > 0) w.bannerT -= dt;
  if (w.shake > 0) w.shake -= dt;
  if (w.flash > 0) w.flash -= dt;
  if (w.comboT > 0) {
    w.comboT -= dt;
    if (w.comboT <= 0) { w.combo = 1; w.comboChain = 0; }
  }
  if (w.frostT > 0) w.frostT -= dt;
  if (w.power && (w.power.t -= dt) <= 0) w.power = null;
  if (w.mode !== "playing") {
    // Title backdrop: wisps drift in and dissolve at the glow, harmlessly.
    if (w.mode === "title") {
      if (w.enemies.length < 7 && Math.random() < 0.02) spawnEnemy(w, "wisp");
      for (let i = w.enemies.length - 1; i >= 0; i--) {
        const e = w.enemies[i];
        const a = Math.atan2(CFG.CY - e.y, CFG.CX - e.x);
        e.x += Math.cos(a) * CFG.SPEEDS.wisp * 0.6 * dt * 60;
        e.y += Math.sin(a) * CFG.SPEEDS.wisp * 0.6 * dt * 60;
        if (dist(e.x, e.y, CFG.CX, CFG.CY) < CFG.GLOW_R) { burst(w, e.x, e.y, "#7c3aed", 4, 1); w.enemies.splice(i, 1); }
      }
    }
    for (const pt of w.particles) { pt.x += pt.vx; pt.y += pt.vy; pt.life -= 1; }
    w.particles = w.particles.filter((pt) => pt.life > 0);
    return;
  }

  const p = w.player;
  const step = dt * 60;

  // Aim at the mouse; move with WASD / arrows.
  p.aim = Math.atan2(input.mouse.y - p.y, input.mouse.x - p.x);
  w._aimX = input.mouse.x;
  w._aimY = input.mouse.y;
  const mv = input.moveVector();
  let spd = CFG.PLAYER_SPEED;
  if (p.dashT > 0) {
    p.dashT -= dt;
    spd = CFG.DASH_SPEED;
    p.x += p.dashX * spd * step;
    p.y += p.dashY * spd * step;
  } else {
    p.x = clamp(p.x + mv.dx * spd * step, 20, CFG.W - 20);
    p.y = clamp(p.y + mv.dy * spd * step, 20, CFG.H - 20);
  }
  if (p.dashCd > 0) p.dashCd -= dt;
  // Keep the warden out of the lantern's post.
  const dl = dist(p.x, p.y, CFG.CX, CFG.CY);
  if (dl < CFG.LANTERN_R + CFG.PLAYER_R + 4) {
    const a = Math.atan2(p.y - CFG.CY, p.x - CFG.CX);
    p.x = CFG.CX + Math.cos(a) * (CFG.LANTERN_R + CFG.PLAYER_R + 4);
    p.y = CFG.CY + Math.sin(a) * (CFG.LANTERN_R + CFG.PLAYER_R + 4);
  }

  // Dash (Space): a short burst, 2 s cooldown.
  if (input.dash && p.dashCd <= 0 && p.dashT <= 0) {
    const dx = mv.dx || Math.cos(p.aim), dy = mv.dy || Math.sin(p.aim);
    const len = Math.hypot(dx, dy) || 1;
    p.dashX = dx / len; p.dashY = dy / len;
    p.dashT = CFG.DASH_TIME;
    p.dashCd = CFG.DASH_COOLDOWN;
    sfx.dash();
    burst(w, p.x, p.y, "#fde68a", 6, 1.5);
  }
  input.dash = false;

  // Fire while the mouse is held: a light bolt toward the aim.
  w.fireT -= dt;
  if (input.mouse.down && w.fireT <= 0) {
    w.fireT = CFG.FIRE_INTERVAL;
    const spread = w.power && w.power.kind === "spread";
    const angles = spread ? [-0.16, 0, 0.16] : [0];
    for (const off of angles) {
      const a = p.aim + off;
      w.bolts.push({
        x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18,
        vx: Math.cos(a) * CFG.BOLT_SPEED, vy: Math.sin(a) * CFG.BOLT_SPEED,
        hit: new Set(),
      });
    }
    sfx.shoot();
  }

  // Waves: spawn from the queue, then a breather and the next wave.
  if (w.spawnQueue.length > 0) {
    w.spawnT -= dt;
    if (w.spawnT <= 0) {
      spawnEnemy(w, w.spawnQueue.shift());
      w.spawnT = Math.max(0.35, 0.9 - w.wave * 0.06);
    }
  } else if (w.enemies.length === 0 && w.breather <= 0) {
    // Wave cleared.
    const bonus = CFG.WAVE_CLEAR_BONUS * w.wave;
    w.score += bonus;
    floatText(w, CFG.CX, CFG.CY - 70, `WAVE CLEAR +${bonus}`, "#fde68a");
    showMsg(w, `Wave ${w.wave} cleared! +${bonus} bonus.`);
    w.breather = CFG.WAVE_BREATHER;
  }
  if (w.breather > 0) {
    w.breather -= dt;
    if (w.breather <= 0) startWave(w, w.wave + 1);
  }

  // Enemies.
  const slow = w.frostT > 0 ? CFG.FROST_SLOW : 1;
  for (let i = w.enemies.length - 1; i >= 0; i--) {
    const e = w.enemies[i];
    const dLantern = dist(e.x, e.y, CFG.CX, CFG.CY);
    if (e.kind === "wisp" || e.kind === "mite") {
      const a = Math.atan2(CFG.CY - e.y, CFG.CX - e.x) + Math.sin(e.wob) * 0.35;
      const sp = CFG.SPEEDS[e.kind] * (e.kind === "mite" && !e.split ? CFG.SPEEDS.miteSplit / CFG.SPEEDS.mite : 1) * slow * (1 + w.wave * 0.03);
      e.x += Math.cos(a) * sp * step;
      e.y += Math.sin(a) * sp * step;
      e.wob += 0.05 * step;
    } else if (e.kind === "dart") {
      if (e.state === "stalk") {
        const a = Math.atan2(CFG.CY - e.y, CFG.CX - e.x);
        e.x += Math.cos(a) * CFG.SPEEDS.dart * slow * step;
        e.y += Math.sin(a) * CFG.SPEEDS.dart * slow * step;
        e.t -= dt;
        if (e.t <= 0 && dLantern < 320) { e.state = "windup"; e.t = 0.5; }
      } else if (e.state === "windup") {
        e.t -= dt;
        // Telegraph: lock the lantern's position (it does not move, so the
        // line reads as a warning, not a dodge puzzle).
        e.tx = CFG.CX; e.ty = CFG.CY;
        if (e.t <= 0) { e.state = "lunge"; e.t = 0.55; }
      } else { // lunge
        const a = Math.atan2(e.ty - e.y, e.tx - e.x);
        e.x += Math.cos(a) * CFG.SPEEDS.dartLunge * slow * step;
        e.y += Math.sin(a) * CFG.SPEEDS.dartLunge * slow * step;
        e.t -= dt;
        if (e.t <= 0) { e.state = "stalk"; e.t = rand(0.6, 1.4); }
      }
    } else if (e.kind === "bulwark") {
      const a = Math.atan2(CFG.CY - e.y, CFG.CX - e.x);
      e.x += Math.cos(a) * CFG.SPEEDS.bulwark * slow * (1 + w.wave * 0.02) * step;
      e.y += Math.sin(a) * CFG.SPEEDS.bulwark * slow * step;
    }
    // Reached the lantern: a flame burns out.
    if (dLantern < CFG.LANTERN_R + e.r * 0.6) {
      w.enemies.splice(i, 1);
      lanternHit(w, e);
      if (w.mode !== "playing") return;
      continue;
    }
  }

  // Bolts fly, and die on what they hit (unless Pierce).
  const pierce = w.power && w.power.kind === "pierce";
  for (let i = w.bolts.length - 1; i >= 0; i--) {
    const b = w.bolts[i];
    b.x += b.vx * step;
    b.y += b.vy * step;
    if (b.x < -20 || b.x > CFG.W + 20 || b.y < -20 || b.y > CFG.H + 20) { w.bolts.splice(i, 1); continue; }
    for (let j = w.enemies.length - 1; j >= 0; j--) {
      const e = w.enemies[j];
      if (b.hit.has(e)) continue;
      if (dist(b.x, b.y, e.x, e.y) < e.r + CFG.BOLT_R) {
        const near = dist(e.x, e.y, CFG.CX, CFG.CY) < CFG.GLOW_R;
        e.hp -= 1;
        b.hit.add(e);
        burst(w, b.x, b.y, "#fde68a", 4, 1.2);
        if (e.hp <= 0) killEnemy(w, e, j, near);
        else if (!pierce) { w.bolts.splice(i, 1); break; }
        if (!pierce) { w.bolts.splice(i, 1); break; }
      }
    }
  }

  // Power-up drops: expire, or get grabbed by walking over them.
  for (let i = w.drops.length - 1; i >= 0; i--) {
    const d = w.drops[i];
    d.t -= dt;
    if (d.t <= 0) { w.drops.splice(i, 1); continue; }
    if (dist(p.x, p.y, d.x, d.y) < CFG.PLAYER_R + 14) {
      applyPowerup(w, d.kind);
      burst(w, d.x, d.y, "#fde68a", 10, 2);
      w.drops.splice(i, 1);
    }
  }

  // Particles and floating score text.
  for (const pt of w.particles) { pt.x += pt.vx; pt.y += pt.vy; pt.life -= 1; }
  w.particles = w.particles.filter((pt) => pt.life > 0);
  for (const f of w.floats) { f.y -= 0.6; f.life -= 1; }
  w.floats = w.floats.filter((f) => f.life > 0);
}
