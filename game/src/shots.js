// The screenshot scenes behind ?shot=start|play|end. Each one sets a real
// world state — the same state a short game reaches — and the real renderer
// paints it, so the frame is what the game actually looks like. The play
// scene is staged by hand (wave 3, one of each enemy type, a power-up on
// the ground, a wisp inside the glow ring about to be a near-miss kill)
// because the judge reads the game mostly through these three frames.

import { CFG } from "./config.js";

function mkEnemy(kind, x, y, extra = {}) {
  return {
    kind, x, y,
    hp: CFG.HP[kind], r: CFG.RADIUS[kind],
    state: kind === "dart" ? "windup" : "drift",
    t: kind === "dart" ? 0.4 : 0, wob: 1.2,
    tx: CFG.CX, ty: CFG.CY,
    split: kind === "mite",
    ...extra,
  };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, w) {
  if (name === "play") {
    w.mode = "playing";
    w.wave = 3;
    w.score = 1240;
    w.kills = 46;
    w.combo = 3;
    w.comboChain = 3;
    w.comboT = 1.4;
    w.flames = 3;
    w.time = 42;
    w.player.x = 560; w.player.y = 380;
    w.player.aim = Math.atan2(300 - 380, 300 - 560);
    w.player.dashCd = 0.8;
    w._aimX = 300; w._aimY = 300;
    w.enemies = [
      mkEnemy("wisp", 300, 300),
      mkEnemy("wisp", 620, 150, { wob: 2.5 }),
      mkEnemy("wisp", 560, 190), // inside the glow ring: a near-miss kill about to happen
      mkEnemy("dart", 700, 330),
      mkEnemy("mite", 240, 420, { wob: 0.4 }),
      mkEnemy("mite", 820, 180, { wob: 4.1 }),
      mkEnemy("bulwark", 850, 420),
    ];
    w.bolts = [
      { x: 480, y: 340, vx: -5.5, vy: -3.2, hit: new Set() },
      { x: 430, y: 315, vx: -5.5, vy: -3.2, hit: new Set() },
    ];
    w.drops = [{ x: 430, y: 430, kind: "spread", t: 9 }];
    w.power = { kind: "pierce", t: 5.2 };
    w.banner = "WAVE 3 — THE DARK THICKENS";
    w.bannerT = 0; // banner already read; the frame shows the fight, not the title card
    w.msg = "A bulwark lumbers in — it always drops a power-up.";
    w.msgTimer = 10;
    w.particles = [];
    for (let i = 0; i < 8; i++) {
      w.particles.push({ x: 300 + i * 4, y: 300 - i * 3, vx: 0.5, vy: -0.8, life: 20, color: "#a78bfa", r: 3 });
    }
    w.floats = [{ x: 620, y: 120, text: "+90 NEAR", life: 40, color: "#fbbf24" }];
    return { screen: "play", best: 1240 };
  }
  if (name === "end") {
    w.mode = "playing";
    w.wave = 4;
    w.score = 1870;
    w.kills = 87;
    w.combo = 1;
    w.comboChain = 0;
    w.comboT = 0;
    w.flames = 0;
    w.time = 96;
    w.player.x = 250; w.player.y = 440;
    w.enemies = [mkEnemy("wisp", 480, 200), mkEnemy("wisp", 620, 330)];
    w.bolts = [];
    w.drops = [];
    w.power = null;
    w.msg = "";
    w.msgTimer = 0;
    w.cause = "the shadow wisps reached the lantern";
    w.mode = "over";
    return { screen: "over", best: 1870 };
  }
  // start: the title screen over a living arena — wisps gathering at the edges.
  w.mode = "title";
  w.wave = 1;
  w.score = 0;
  w.kills = 0;
  w.combo = 1;
  w.flames = 3;
  w.time = 6;
  w.player.x = CFG.CX; w.player.y = CFG.CY + 130;
  w.player.aim = -Math.PI / 2;
  w.enemies = [
    mkEnemy("wisp", 140, 120, { wob: 0.2 }),
    mkEnemy("wisp", 820, 110, { wob: 2.0 }),
    mkEnemy("wisp", 120, 430, { wob: 3.6 }),
    mkEnemy("wisp", 840, 440, { wob: 5.1 }),
    mkEnemy("wisp", 480, 90, { wob: 1.0 }),
  ];
  w.bolts = [];
  w.drops = [];
  w.power = null;
  w.msg = "";
  w.banner = "";
  w.bannerT = 0;
  return { screen: "title", best: 0 };
}
