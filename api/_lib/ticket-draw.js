/* Draws the personal guest ticket used in the welcome email (1160×640 PNG).
   Same design as email-design/gen.html, ported to @napi-rs/canvas. */
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { fileURLToPath } from "node:url";

const font = f => fileURLToPath(new URL(`./fonts/${f}`, import.meta.url));
let ready = false;
function loadFonts() {
  if (ready) return; ready = true;
  GlobalFonts.registerFromPath(font("bowlby-one-latin-400-normal.woff2"), "Bowlby One");
  GlobalFonts.registerFromPath(font("bricolage-grotesque-latin-opsz-normal.woff2"), "Bricolage Grotesque");
  GlobalFonts.registerFromPath(font("vt323-latin-400-normal.woff2"), "VT323");
  // Sinhala and Tamil names: used when a name or role has letters the display fonts don't cover
  GlobalFonts.registerFromPath(font("noto-sans-sinhala-sinhala-700-normal.woff2"), "Noto Sans Sinhala");
  GlobalFonts.registerFromPath(font("noto-sans-tamil-tamil-700-normal.woff2"), "Noto Sans Tamil");
}

const Y = "#FECD04", BG = "#0F0E0D", INK = "#E9E8E4", MUTE = "#A39E93";
const FALLBACK = '"Noto Sans Sinhala", "Noto Sans Tamil"';
const D = `"Bowlby One", ${FALLBACK}`, B = `"Bricolage Grotesque", ${FALLBACK}`, M = '"VT323"';
const latin = s => /^[\u0000-\u024f\u2000-\u206f]*$/.test(s);

/* the ✦ is drawn as a shape so it never depends on a font having the glyph */
function star(x, cx, cy, r) {
  x.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? r * 0.28 : r;
    x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  x.closePath(); x.fill();
}

/* largest font size between max and min (step 2) at which text fits width, or 0 */
function fit(x, text, f, max, min, width) {
  for (let s = max; s >= min; s -= 2) { x.font = f(s); if (x.measureText(text).width <= width) return s; }
  return 0;
}
function ellipsis(x, text, width) {
  if (x.measureText(text).width <= width) return text;
  let t = text; while (t.length > 1 && x.measureText(t + "…").width > width) t = t.slice(0, -1);
  return t.replace(/[\s·,&]+$/, "") + "…";
}

export async function drawTicket(p) {
  loadFonts();
  const W = 1160, H = 640, cv = createCanvas(W, H), x = cv.getContext("2d");
  x.fillStyle = BG; x.fillRect(0, 0, W, H);
  const tx = 40, ty = 30, tw = W - 96, th = H - 86, hh = 150, line = "#3A3833";
  x.save(); x.shadowColor = "rgba(0,0,0,.6)"; x.shadowOffsetX = 16; x.shadowOffsetY = 16; x.fillStyle = "#1D1C1A";
  x.beginPath(); x.roundRect(tx, ty, tw, th, 28); x.fill(); x.restore();
  x.strokeStyle = Y; x.lineWidth = 5; x.beginPath(); x.roundRect(tx, ty, tw, th, 28); x.stroke();
  x.fillStyle = Y; x.beginPath(); x.roundRect(tx, ty, tw, hh, [28, 28, 0, 0]); x.fill();

  /* header: ADMIT ONE ✦ EARLY ACCESS / GIGEKA, NO. 042 */
  x.fillStyle = "#000"; x.font = `38px ${M}`;
  x.fillText("ADMIT ONE", tx + 44, ty + 62);
  const w1 = x.measureText("ADMIT ONE ").width; star(x, tx + 44 + w1 + 12, ty + 50, 14);
  x.fillText("EARLY ACCESS", tx + 44 + w1 + 34, ty + 62);
  x.font = `62px ${D}`; x.fillText("GIGEKA", tx + 44, ty + 128);
  x.textAlign = "right"; x.font = `38px ${M}`; x.fillText("NO.", tx + tw - 44, ty + 62);
  x.font = `68px ${D}`; x.fillText(p.no, tx + tw - 44, ty + 130); x.textAlign = "left";
  x.fillStyle = BG; [tx, tx + tw].forEach(c => { x.beginPath(); x.arc(c, ty + hh, 30, 0, 7); x.fill(); });
  x.strokeStyle = line; x.setLineDash([16, 12]); x.lineWidth = 4;
  x.beginPath(); x.moveTo(tx + 46, ty + hh + 2); x.lineTo(tx + tw - 46, ty + hh + 2); x.stroke(); x.setLineDash([]);

  /* left: the big number */
  const lx = tx + 60, bodyY = ty + hh;
  x.fillStyle = MUTE; x.font = `40px ${M}`; x.fillText("YOU'RE GUEST NO.", lx, bodyY + 78);
  let ns = p.no.length > 3 ? 150 : 190;
  x.fillStyle = Y; x.font = `${ns}px ${D}`;
  while (x.measureText(p.no).width > 430 && ns > 90) { ns -= 10; x.font = `${ns}px ${D}`; }
  x.fillText(p.no, lx - 6, bodyY + 262);

  /* right: name, role pill, barcode, invite code */
  const rx = tx + 520, rw = tw - 520 - 56;
  const nm = latin(p.name) ? p.name.toUpperCase() : p.name;
  const nf = s => `${latin(p.name) ? "" : "700 "}${s}px ${latin(p.name) ? D : FALLBACK}`;
  x.fillStyle = INK;
  const one = fit(x, nm, nf, 60, 40, rw);
  if (one) { x.font = nf(one); x.fillText(nm, rx, bodyY + 120); }
  else {                                                     // long name: two lines
    const words = nm.split(/\s+/); let best = null;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(" "), b = words.slice(i).join(" ");
      const s = Math.min(fit(x, a, nf, 44, 28, rw) || 0, fit(x, b, nf, 44, 28, rw) || 0);
      if (s && (!best || s > best.s)) best = { a, b, s };
    }
    if (best) { x.font = nf(best.s); x.fillText(best.a, rx, bodyY + 120 - best.s * 0.98); x.fillText(best.b, rx, bodyY + 120); }
    else { x.font = nf(28); x.fillText(ellipsis(x, nm, rw), rx, bodyY + 120); }
  }

  const tag = latin(p.role) ? p.role.toUpperCase() : p.role;
  const tf = s => `800 ${s}px ${B}`;
  const ts = fit(x, tag, tf, 30, 22, rw - 52) || 22; x.font = tf(ts);
  const tagText = ellipsis(x, tag, rw - 52);
  const tw2 = x.measureText(tagText).width + 52;
  x.fillStyle = Y; x.beginPath(); x.roundRect(rx, bodyY + 148, tw2, 52, 26); x.fill();
  x.fillStyle = "#000"; x.fillText(tagText, rx + 26, bodyY + 174 + ts * 0.34);

  let s = 0; for (const c of p.code) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  x.fillStyle = INK; let bx = rx;
  while (bx < rx + rw - 10) { const w = 3 + Math.floor(rnd() * 8); if (rnd() > .3) x.fillRect(bx, bodyY + 238, w, 70); bx += w + 4; }
  x.fillStyle = MUTE; x.font = `36px ${M}`; x.fillText("INVITE CODE  " + p.code.toUpperCase(), rx, bodyY + 352);
  return cv.encode("png");
}
