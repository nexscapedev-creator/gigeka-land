/* Renders the Christmas track the record plays: a lo-fi beat around two public-domain carols,
   Jingle Bells (1857) and Deck the Halls (traditional). Everything is synthesised here, no samples.
   node scripts/make-xmas-track.mjs out.wav && ffmpeg -i out.wav -b:a 128k music-xmas.mp3 */
import { writeFileSync } from "node:fs";

const SR = 44100, BPM = 98, BEAT = 60 / BPM * SR, BARS = 52, N = Math.round(BARS * 4 * BEAT);
const mk = () => [new Float32Array(N), new Float32Array(N)];
const dry = mk(), wet = mk();                    // wet feeds the reverb
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const hz = m => 440 * 2 ** ((m - 69) / 12), TAU = Math.PI * 2;
const swing = b => { const e = Math.floor(b * 2), f = b * 2 - e; return (e + (e % 2 ? .16 : 0) + f) / 2; };

/* add a voice at a beat; tails wrap round so the loop is seamless */
function voice(beat, secs, gain, pan, send, fn) {
  const s0 = Math.round(swing(beat) * BEAT), len = Math.round(secs * SR), l = Math.cos((pan + 1) * Math.PI / 4), r = Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < len; i++) {
    const fade = Math.min(1, (len - i) / 400), v = fn(i / SR, i) * gain * fade, k = (s0 + i) % N;
    dry[0][k] += v * l; dry[1][k] += v * r; wet[0][k] += v * l * send; wet[1][k] += v * r * send;
  }
}
const bell = (b, m, g = .2, pan = .12) => { const f = hz(m); voice(b, 2.2, g, pan, .5, t =>
  Math.min(1, t * 400) * (Math.sin(TAU * f * t + 1.5 * Math.exp(-t * 9) * Math.sin(TAU * f * 3.01 * t)) * Math.exp(-t * 2.6) + .22 * Math.sin(TAU * f * 4 * t) * Math.exp(-t * 7))); };
const keys = (b, m, beats, g = .055, pan = 0) => { const f = hz(m), d = beats * 60 / BPM; voice(b, d + .35, g, pan, .3, t =>
  Math.min(1, t * 90) * (t > d ? Math.exp(-(t - d) * 14) : 1) * Math.exp(-t * .75) * (1 + .15 * Math.sin(TAU * 4.6 * t)) * Math.sin(TAU * f * t + (.35 + .9 * Math.exp(-t * 5)) * Math.sin(TAU * f * t))); };
const bass = (b, m, beats, g = .27) => { const f = hz(m), d = beats * 60 / BPM; voice(b, d + .06, g, 0, 0, t =>
  Math.min(1, t * 160) * (t > d ? Math.exp(-(t - d) * 60) : 1) * Math.exp(-t * .9) * Math.tanh(1.5 * Math.sin(TAU * f * t))); };
const kick = (b, g = .55) => voice(b, .32, g, 0, 0, t => Math.sin(TAU * (48 * t + 5.2 * (1 - Math.exp(-t * 32)))) * Math.exp(-t * 11));
const snare = (b, g = .2) => { let lp = 0; voice(b, .22, g, .04, .25, t => { const n = rnd(); lp += (n - lp) * .45; return lp * 1.5 * Math.exp(-t * 19) + .5 * Math.sin(TAU * 188 * t) * Math.exp(-t * 28); }); };
const hat = (b, g = .045) => { let p = 0; voice(b, .06, g, -.3, .05, t => { const n = rnd(), h = n - p; p = n; return h * Math.exp(-t * 75); }); };
const sleigh = (b, g = .05) => { let p = 0; const fs = [5230, 6470, 7610, 8890]; voice(b, .2, g, .38, .3, t => { const n = rnd(), h = n - p; p = n;
  return (h * .45 + fs.reduce((s, f, i) => s + Math.sin(TAU * f * t + i), 0) * .22) * Math.min(1, t * 200) * Math.exp(-t * 21); }); };

/* note names: C5 = 72; each entry is [midi, beats] */
const E = 76, F = 77, G = 79, A = 81, B = 83, C = 72, D = 74, C6 = 84;
const jingleA = [[E,1],[E,1],[E,2],[E,1],[E,1],[E,2],[E,1],[G,1],[C,1.5],[D,.5],[E,4],[F,1],[F,1],[F,1.5],[F,.5],[F,1],[E,1],[E,1],[E,.5],[E,.5]];
const jingle = [...jingleA, [E,1],[D,1],[D,1],[E,1],[D,2],[G,2], ...jingleA, [G,1],[G,1],[F,1],[D,1],[C,4]];
const falala = [[G,1.5],[F,.5],[E,1],[D,1],[C,1],[D,1],[E,1],[C,1],[D,.5],[E,.5],[F,.5],[D,.5],[E,1.5],[D,.5],[C,1],[71,1],[C,2]];
const deck = [...falala, ...falala, [D,1.5],[E,.5],[F,1],[D,1],[E,1.5],[F,.5],[G,1],[D,1],[E,.5],[78,.5],[G,1],[A,.5],[B,.5],[C6,1],[B,1],[A,1],[G,2],
  [G,1.5],[F,.5],[E,1],[D,1],[C,1],[D,1],[E,1],[C,1],[A,.5],[A,.5],[A,.5],[A,.5],[G,1.5],[F,.5],[E,1],[D,1],[C,2]];

/* chords: [bass, ...voicing]; one string per bar, two chords split the bar */
const CH = { C: [36,55,59,64], Am: [45,55,60,64], C7: [36,58,64,67], F: [41,57,60,64], D7: [38,54,60,64], G7: [43,53,59,64], Dm: [38,53,57,60], G: [43,55,59,62], Em: [40,55,59,62], C6: [36,55,57,64] };
const jCh = "C|Am|C|C7|F|C|D7|G7|C|Am|C|C7|F|C|Dm G7|C6", dCh = "C|Am|Dm C|G7 C|C|Am|Dm C|G7 C|G7|C G7|C D7|D7 G|C|Am|F C|G7 C6";
const prog = `F|Em|Dm|G7|${jCh}|${dCh}|${jCh}`.split("|");

prog.forEach((bar, i) => {
  const cs = bar.split(" "), len = 4 / cs.length;
  cs.forEach((c, j) => {
    const [root, ...v] = CH[c], b = i * 4 + j * len;
    v.forEach((m, k) => keys(b + k * .02, m, len * .92, .06, (k - 1) * .35));
    if (len === 4) { keys(b + 2.5, v[2], 1, .035, .3); bass(b, root, 1.4); bass(b + 1.5, root, .45, .2); bass(b + 2.5, root + 7 > 47 ? root - 5 : root + 7, 1.2, .23); }
    else { bass(b, root, 1.3); bass(b + 1.5, root, .4, .2); }
  });
  const b = i * 4, intro = i < 4, fill = i % 8 === 3 && i > 4;
  for (let k = 0; k < 8; k++) { sleigh(b + k / 2, k % 2 ? .032 : .06); if (!intro) hat(b + k / 2, k % 2 ? .05 : .032); }
  if (!intro || i > 1) { kick(b); kick(b + 2.5, .45); }
  if (!intro) { snare(b + 1); snare(b + 3); if (fill) snare(b + 3.75, .1); }
});
const play = (notes, at, g, shift = 0, pan) => { let b = at; for (const [m, d] of notes) { bell(b, m + shift, g, pan); b += d; } if (b - at !== 64) throw new Error("melody is " + (b - at) + " beats"); };
[[84,0],[79,1],[76,2],[79,3],[83,4],[79,5],[74,6],[79,7],[81,8],[77,9],[74,10],[77,11],[79,12],[83,13],[86,14]].forEach(([m, b]) => bell(b, m, .1, -.2));
play(jingle, 16, .2);
play(deck, 80, .2);
play(jingle, 144, .19); play(jingle, 144, .07, 12, -.4);        // last time round, an octave sparkle on top

/* small room reverb, run round the loop twice so its tail wraps too */
for (let c = 0; c < 2; c++) {
  const out = new Float32Array(N);
  for (const d of [1557, 1617, 1491, 1422, 1277, 1356].map(x => x + c * 23)) {
    const buf = new Float32Array(d); let p = 0, lp = 0;
    for (let i = 0; i < N * 2; i++) { const y = buf[p]; lp += (y - lp) * .6; buf[p] = wet[c][i % N] + lp * .83; p = (p + 1) % d; if (i >= N) out[i - N] += y; }
  }
  for (const d of [556, 441, 341]) { const buf = new Float32Array(d); let p = 0;
    for (let i = 0; i < N * 2; i++) { const x = out[i % N], y = buf[p]; if (i >= N) { out[i - N] = y - x * .5; } buf[p] = x + y * .5; p = (p + 1) % d; } }
  /* warm low-pass, vinyl dust, soft limit */
  let lp = 0, pop = 0;
  for (let i = 0; i < N; i++) {
    lp += (dry[c][i] + out[i] * .07 - lp) * .72;
    if (Math.abs(rnd()) > .99988) pop = rnd() * .05; pop *= .82;
    dry[c][i] = lp + pop + rnd() * .0012;
  }
}
let peak = 0; for (const ch of dry) for (const v of ch) peak = Math.max(peak, Math.abs(v));
const wav = Buffer.alloc(44 + N * 4), drive = 1.9 / peak, norm = .89 / Math.tanh(1.9);
wav.write("RIFF", 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(N * 4, 40);
let sq = 0; for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) { const v = Math.tanh(dry[c][i] * drive) * norm; sq += v * v; wav.writeInt16LE(Math.round(v * 32767), 44 + i * 4 + c * 2); }
writeFileSync(process.argv[2], wav);
console.log(`${(N / SR).toFixed(1)}s, raw peak ${peak.toFixed(2)}, loudness ${(10 * Math.log10(sq / N / 2)).toFixed(1)} dB`);
