// LANTERNFALL — Warden of the Last Lantern: tuning numbers and palette.
//
// One place for every number the game balances on. A dark circular arena,
// 960x540; one warm lantern burns at the center and cold violet wisps
// crawl in from the edges. Shoot them before they reach it. A wisp that
// touches the lantern burns one of its 3 flames out; lose all 3 and the
// light dies. Waves grow: wave N sends 6 + 3N wisps, unlocking darts at
// wave 2, mites at 3, bulwarks at 4.

export const CFG = {
  W: 960,
  H: 540,
  CX: 480, // lantern x
  CY: 270, // lantern y
  LANTERN_R: 30, // lantern body radius
  GLOW_R: 150, // near-miss ring: kills inside it pay x3
  FLAMES: 3,
  PLAYER_R: 13,
  PLAYER_SPEED: 3.1, // px per frame at 60 fps
  DASH_SPEED: 9.5,
  DASH_TIME: 0.16, // seconds of dash
  DASH_COOLDOWN: 2.0, // seconds
  BOLT_SPEED: 8.5,
  BOLT_R: 4,
  FIRE_INTERVAL: 0.16, // seconds between bolts while holding fire
  COMBO_WINDOW: 2.0, // seconds to chain a kill and raise the multiplier
  COMBO_MAX: 5,
  WAVE_BASE: 6, // wave N sends WAVE_BASE + 3N wisps
  WAVE_STEP: 3,
  WAVE_BREATHER: 3.0, // seconds between waves
  WAVE_CLEAR_BONUS: 100, // x wave number
  KILL_SCORE: 10,
  NEAR_MULT: 3, // near-miss kill inside the glow ring
  POWERUP_CHANCE_WISP: 0.06, // rare wisp drop
  POWERUP_DURATION: 8.0, // seconds a grabbed power lasts
  FROST_SLOW: 0.45, // enemy speed factor while Frost runs
  FROST_DURATION: 5.0,
  SPEEDS: {
    wisp: 0.75,
    dart: 0.9, // drift speed; lunge is much faster
    dartLunge: 5.2,
    mite: 1.15,
    miteSplit: 1.7,
    bulwark: 0.45,
  },
  HP: { wisp: 1, dart: 1, mite: 1, bulwark: 3 },
  RADIUS: { wisp: 13, dart: 11, mite: 9, bulwark: 24 },
  SCORE: { wisp: 10, dart: 15, mite: 10, bulwark: 40 },
};

export const PAL = {
  bg: "#0b0714",
  arena: "#140d24",
  arenaRing: "#241a3d",
  lantern: "#fbbf24",
  lanternCore: "#fef3c7",
  ember: "#f97316",
  bolt: "#fde68a",
  wisp: "#7c3aed",
  wispEye: "#e9d5ff",
  dart: "#a855f7",
  mite: "#6d28d9",
  bulwark: "#4c1d95",
  bulwarkEye: "#f0abfc",
  powerSpread: "#f472b6",
  powerPierce: "#38bdf8",
  powerFrost: "#7dd3fc",
  powerEmber: "#fb923c",
  hudBg: "rgba(10, 6, 20, 0.78)",
  hudGold: "#fde68a",
  text: "#f3e8ff",
  muted: "#a78bfa",
  danger: "#f87171",
};

export const BEST_KEY = "lanternfall.best";
