// Sound — Web Audio only, no files. One beep() helper plus a tiny
// low drone loop. Lazy AudioContext on the first gesture, so it never
// blocks loading.

let AC = null;
let muted = false;
export function toggleMute() { muted = !muted; return muted; }

export function beep(freq, dur, type = "sine", vol = 0.07, slideTo = null) {
  if (muted) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, AC.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, AC.currentTime + dur);
    g.gain.setValueAtTime(vol, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + dur);
    o.connect(g); g.connect(AC.destination);
    o.start(); o.stop(AC.currentTime + dur);
  } catch { /* sound is a bonus, never a failure */ }
}

export const sfx = {
  shoot: () => beep(880, 0.07, "square", 0.045, 520),
  kill: () => { beep(520, 0.1, "triangle", 0.07, 180); },
  nearKill: () => { beep(660, 0.08, "triangle", 0.08); setTimeout(() => beep(990, 0.14, "triangle", 0.08), 60); },
  split: () => beep(300, 0.12, "sawtooth", 0.06, 520),
  flame: () => { beep(196, 0.5, "sawtooth", 0.1, 65); setTimeout(() => beep(98, 0.7, "sine", 0.09, 49), 120); },
  wave: () => { [392, 523, 659].forEach((f, i) => setTimeout(() => beep(f, 0.16, "triangle", 0.07), i * 110)); },
  powerup: () => { [784, 988, 1175].forEach((f, i) => setTimeout(() => beep(f, 0.12, "sine", 0.07), i * 70)); },
  dash: () => beep(440, 0.12, "sine", 0.05, 880),
  hurt: () => beep(140, 0.25, "sawtooth", 0.09),
  win: () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.25, "triangle", 0.08), i * 140)); },
  lose: () => { [330, 262, 196, 131].forEach((f, i) => setTimeout(() => beep(f, 0.4, "sine", 0.08), i * 200)); },
};

// A low night drone: a slow minor pulse under the game, quiet enough to sit behind the shots.
let musicTimer = null;
export function startMusic() {
  if (musicTimer) return;
  const notes = [110, 110, 131, 98];
  let i = 0;
  musicTimer = setInterval(() => {
    beep(notes[i % notes.length], 0.9, "sine", 0.02);
    beep(notes[i % notes.length] * 2, 0.5, "triangle", 0.012);
    i++;
  }, 900);
}
export function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }
