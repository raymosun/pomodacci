// Centralized sound helpers for Pomodacci
// Small, dependency-free Web Audio utilities

// Use a broader type locally to avoid circular imports
export type FinishSession = "work" | "break";

function getAudioContext(): AudioContext {
  const AudioContextClass =
    "AudioContext" in window
      ? window.AudioContext
      : (window as Window & { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
  return new AudioContextClass();
}

// Master volume (0.0 - 1.0)
let masterVolume = 1.0;
export function setMasterVolume(v: number) {
  // Allow up to 2.0 (200%) so the old baseline maps to 50% on the slider
  masterVolume = Math.max(0, Math.min(2, v));
}
export function getMasterVolume() {
  return masterVolume;
}

// Internal helper for short UI chime notes (brief, non-bell character)
function scheduleChimeNote(
  ac: AudioContext,
  freq: number,
  t0: number,
  baseLevel = 0.16
) {
  const master = ac.createGain();
  const lp = ac.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 4400;
  lp.Q.value = 0.707;
  master.connect(lp);
  lp.connect(ac.destination);

  // Two square oscs with slight width
  const osc1 = ac.createOscillator();
  const g1 = ac.createGain();
  osc1.type = "square";
  osc1.frequency.value = freq;
  g1.gain.setValueAtTime(1.0, t0);
  osc1.connect(g1);
  g1.connect(master);

  const osc2 = ac.createOscillator();
  const g2 = ac.createGain();
  osc2.type = "square";
  osc2.frequency.value = freq;
  osc2.detune.value = -6;
  g2.gain.setValueAtTime(0.25, t0);
  osc2.connect(g2);
  g2.connect(master);

  // Snappy envelope with a slightly longer tail
  const attack = 0.004;
  const decay = 0.2;
  const endTime = t0 + 0.7;
  master.gain.setValueAtTime(0.0, t0);
  master.gain.linearRampToValueAtTime(baseLevel * masterVolume, t0 + attack);
  master.gain.exponentialRampToValueAtTime(
    Math.max(0.001, baseLevel * 0.28 * masterVolume),
    t0 + decay
  );
  master.gain.exponentialRampToValueAtTime(0.0007, endTime);

  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(endTime);
  osc2.stop(endTime);

  window.setTimeout(() => {
    try {
      master.disconnect();
      lp.disconnect();
    } catch {
      /* ignore */
    }
  }, (endTime - ac.currentTime) * 1000 + 50);
}

function scheduleBellNote(
  ac: AudioContext,
  freq: number,
  t0: number,
  baseLevel = 0.18,
  noteDetuneCents = 0
) {
  // Strike-tone inspired partial set with square waves
  type P = {
    mult: number;
    level: number;
    detune?: number; // cents
    attack: number;
    dur: number;
  };

  const humScale = 1.6; // Extend hum for realism

  const parts: P[] = [
    { mult: 0.5, level: 0.24, attack: 0.022, dur: 3.6 }, // hum
    { mult: 1.0, level: 0.45, attack: 0.006, dur: 2.2 }, // prime
    { mult: 1.2, level: 0.26, attack: 0.005, dur: 1.1 }, // tierce
    { mult: 1.5, level: 0.33, attack: 0.0045, dur: 1.5, detune: 2 }, // quint
    { mult: 2.0, level: 0.52, attack: 0.0035, dur: 2.2, detune: -2 }, // nominal
    { mult: 2.0, level: 0.52, attack: 0.0035, dur: 2.2, detune: 2 }, // nominal +
    { mult: 3.0, level: 0.34, attack: 0.0035, dur: 1.6, detune: -3 }, // twelfth
    { mult: 3.0, level: 0.34, attack: 0.0035, dur: 1.6, detune: 3 }, // twelfth +
    { mult: 4.0, level: 0.32, attack: 0.0035, dur: 1.2 }, // double octave
  ];

  // Master chain with lowshelf (boost lows) and lowpass (tame highs)
  const master = ac.createGain();
  const ls = ac.createBiquadFilter();
  ls.type = "lowshelf";
  ls.frequency.value = 200;
  ls.gain.value = 3;
  const lp = ac.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 8200;
  lp.Q.value = 0.707;
  master.connect(ls);
  ls.connect(lp);
  lp.connect(ac.destination);
  master.gain.setValueAtTime(1.0, t0);

  let endTime = t0;

  parts.forEach((p) => {
    const g = ac.createGain();
    g.connect(master);

    const peak = Math.max(0.0008, baseLevel * p.level * masterVolume);
    const aEnd = t0 + p.attack;
    const durScaled = p.mult === 0.5 ? p.dur * humScale : p.dur;
    const dEnd = t0 + durScaled;

    // Click-safe envelope
    g.gain.setValueAtTime(0.0, t0);
    g.gain.linearRampToValueAtTime(peak, aEnd);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0006, peak * 0.002), dEnd);

    const osc = ac.createOscillator();
    osc.type = "square";
    osc.frequency.value = Math.max(1, freq * p.mult);
    const cents = noteDetuneCents + (p.detune ?? 0);
    if (cents) osc.detune.value = cents;
    osc.connect(g);
    osc.start(t0);
    const oStop = dEnd + 0.08;
    osc.stop(oStop);
    if (oStop > endTime) endTime = oStop;
  });

  // Cleanup
  window.setTimeout(() => {
    try {
      master.disconnect();
      ls.disconnect();
      lp.disconnect();
    } catch {
      /* noop */
    }
  }, Math.max(0, endTime - ac.currentTime) * 1000 + 60);
}

// Finish arpeggio for session completion
export function playFinishSound(finished: FinishSession) {
  const ac = getAudioContext();

  // Frequencies (Hz)
  const A4 = 440.0;
  const C5 = 523.25;
  const D5 = 587.33;
  const F5 = 698.46;

  // Sequences (broken chords)
  const workEnd = [A4, C5, F5, D5];
  const breakEnd = [F5, C5, D5, A4];
  const seq = finished === "work" ? workEnd : breakEnd;

  const t0 = ac.currentTime + 0.02; // slight scheduling buffer
  const gapSec = 0.16; // slightly slower than 2x speed, keep same ring length

  // Subtle per-note detunes (in cents) so overlapping rings form gentle beating
  const noteDetunes = [-5, 3, -4, 2];

  seq.forEach((freq, i) => {
    const ts = t0 + i * gapSec;
    scheduleBellNote(ac, freq, ts, 0.075, noteDetunes[i % noteDetunes.length]);
  });
}

// UI chimes
export function playStartChime() {
  const ac = getAudioContext();
  const t0 = ac.currentTime + 0.01;
  const F5 = 698.46;
  scheduleChimeNote(ac, F5, t0, 0.16);
}

export function playPauseChime() {
  const ac = getAudioContext();
  const t0 = ac.currentTime + 0.01;
  const gap = 0.2;
  const D5 = 587.33;
  scheduleChimeNote(ac, D5, t0, 0.15);
  scheduleChimeNote(ac, D5, t0 + gap, 0.14);
}

export function playResetChime() {
  const ac = getAudioContext();
  const t0 = ac.currentTime + 0.01;
  const F4 = 349.23; // One octave below start's F5
  scheduleChimeNote(ac, F4, t0, 0.16);
}
