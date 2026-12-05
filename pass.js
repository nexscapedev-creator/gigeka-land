/* Draws the guest pass as a 1080x1920 story image, and a small confetti burst on joining. */
window.GLPass = (() => {
  const D = '"Bowlby One", Impact, sans-serif', B = '"Bricolage Grotesque", system-ui, sans-serif', M = '"VT323", monospace';
  const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  function rnd(seed){ let h = 2166136261; for(const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296); }

  async function draw(p){
    try { await Promise.all(['400 100px "Bowlby One"', '800 40px "Bricolage Grotesque"', '400 40px "VT323"'].map(f => document.fonts.load(f))); } catch(_) {}
    const logo = await loadImg("logo.webp");
    const W = 1080, H = 1920, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d"), r = rnd(p.code);
    /* yellow, sunburst, dots */
    x.fillStyle = "#FECD04"; x.fillRect(0, 0, W, H);
    x.save(); x.translate(W * .85, 330); x.fillStyle = "rgba(0,0,0,.06)";
    for(let i = 0; i < 28; i += 2){ x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 2600, i * Math.PI / 14, (i + 1) * Math.PI / 14); x.closePath(); x.fill(); } x.restore();
    x.fillStyle = "rgba(0,0,0,.16)";
    for(let yy = H * .6; yy < H; yy += 22) for(let xx = 0; xx < W * .6; xx += 22){ const rr = Math.max(0, 7 * (1 - Math.hypot(xx, H - yy) / (W * .8))); if(rr > .4){ x.beginPath(); x.arc(xx, yy, rr, 0, 7); x.fill(); } }
    /* record */
    const cx = W * .82, cy = 330, R = 300;
    x.fillStyle = "#000"; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
    x.strokeStyle = "rgba(255,255,255,.07)"; x.lineWidth = 2; for(let k = R * .36; k < R - 6; k += 9){ x.beginPath(); x.arc(cx, cy, k, 0, 7); x.stroke(); }
    x.fillStyle = "#E0362C"; x.beginPath(); x.arc(cx, cy, R * .34, 0, 7); x.fill();
    if(logo){ const lw = R * .5, lh = lw * logo.height / logo.width; x.drawImage(logo, cx - lw / 2, cy - lh / 2, lw, lh); }
    /* marquee */
    x.fillStyle = "#000"; x.fillRect(0, 0, W, 70); x.fillStyle = "#FECD04"; x.font = `44px ${M}`; x.textBaseline = "middle";
    let sx = -20; const t = "GUEST LIST ✦ EARLY ACCESS ✦ GIGEKA ✦ "; while(sx < W){ x.fillText(t, sx, 37); sx += x.measureText(t).width; } x.textBaseline = "alphabetic";
    /* headline */
    x.save(); x.translate(70, 760); x.rotate(-.035); x.font = `150px ${D}`;
    ["I'M ON THE", "GUEST LIST"].forEach((l, i) => { x.fillStyle = "#E0362C"; x.fillText(l, 9, i * 150 + 9); x.fillStyle = "#000"; x.fillText(l, 0, i * 150); });
    x.restore();
    /* ticket */
    const tx = 70, ty = 1010, tw = W - 140, th = 640;
    x.save(); x.shadowColor = "rgba(0,0,0,.45)"; x.shadowOffsetX = 16; x.shadowOffsetY = 16; x.fillStyle = "#F6F4EE"; x.beginPath(); x.roundRect(tx, ty, tw, th, 28); x.fill(); x.restore();
    x.strokeStyle = "#000"; x.lineWidth = 6; x.beginPath(); x.roundRect(tx, ty, tw, th, 28); x.stroke();
    x.fillStyle = "#000"; x.beginPath(); x.roundRect(tx, ty, tw, 150, [28, 28, 0, 0]); x.fill();
    x.fillStyle = "#FECD04"; x.font = `40px ${M}`; x.fillText("ADMIT ONE ✦ EARLY ACCESS", tx + 40, ty + 60); x.font = `64px ${D}`; x.fillText("GIGEKA", tx + 40, ty + 125);
    x.textAlign = "right"; x.font = `40px ${M}`; x.fillText("NO.", tx + tw - 40, ty + 60); x.font = `70px ${D}`; x.fillText(p.no, tx + tw - 40, ty + 128); x.textAlign = "left";
    x.fillStyle = "#FECD04"; [ty + 150].forEach(yy => { x.beginPath(); x.arc(tx, yy, 30, 0, 7); x.fill(); x.beginPath(); x.arc(tx + tw, yy, 30, 0, 7); x.fill(); });
    x.strokeStyle = "#000"; x.setLineDash([16, 12]); x.lineWidth = 5; x.beginPath(); x.moveTo(tx + 40, ty + 152); x.lineTo(tx + tw - 40, ty + 152); x.stroke(); x.setLineDash([]);
    x.fillStyle = "#000"; x.textAlign = "center";
    x.font = `44px ${M}`; x.fillText("YOU'RE GUEST NO.", W / 2, ty + 240);
    x.font = `220px ${D}`; x.fillText(p.no, W / 2, ty + 440);
    let size = 72; x.font = `${size}px ${D}`; while(x.measureText(p.name.toUpperCase()).width > tw - 100 && size > 36){ size -= 4; x.font = `${size}px ${D}`; }
    x.fillText(p.name.toUpperCase(), W / 2, ty + 530);
    x.font = `800 34px ${B}`; const tag = p.role.toUpperCase(), tw2 = x.measureText(tag).width + 56;
    x.fillStyle = "#000"; x.beginPath(); x.roundRect(W / 2 - tw2 / 2, ty + 562, tw2, 54, 27); x.fill(); x.fillStyle = "#FECD04"; x.fillText(tag, W / 2, ty + 600);
    x.textAlign = "left";
    /* barcode strip */
    x.fillStyle = "#000"; let bx = 170; while(bx < W - 170){ const w = 3 + Math.floor(r() * 8); if(r() > .3) x.fillRect(bx, 1700, w, 90); bx += w + 4; }
    x.font = `40px ${M}`; x.textAlign = "center"; x.fillText(p.code.toUpperCase(), W / 2, 1830);
    x.font = `800 34px ${B}`; x.fillText("Join me: " + p.site.replace(/^https?:\/\//, ""), W / 2, 1885); x.textAlign = "left";
    return cv;
  }

  function confetti(){
    if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cv = document.createElement("canvas"); cv.className = "confetti"; cv.width = innerWidth; cv.height = innerHeight; document.body.appendChild(cv);
    const x = cv.getContext("2d"), cols = ["#000", "#E0362C", "#F6F4EE", "#FECD04"];
    const bits = Array.from({ length: 140 }, () => ({ x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight * .45, vx: (Math.random() - .5) * 16, vy: -Math.random() * 16 - 6, s: 6 + Math.random() * 8, a: Math.random() * 6, va: (Math.random() - .5) * .3, c: cols[Math.floor(Math.random() * cols.length)] }));
    let f = 0; (function tick(){ x.clearRect(0, 0, cv.width, cv.height);
      bits.forEach(b => { b.vy += .45; b.x += b.vx; b.y += b.vy; b.a += b.va; x.save(); x.translate(b.x, b.y); x.rotate(b.a); x.fillStyle = b.c; x.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); x.restore(); });
      if(++f < 140) requestAnimationFrame(tick); else cv.remove(); })();
  }
  return { draw, confetti };
})();
