/* Draws the shareable guest pass, with looks, sizes and headlines people can pick. Also the confetti burst. */
window.GLPass = (() => {
  const D = '"Bowlby One", Impact, sans-serif', B = '"Bricolage Grotesque", system-ui, sans-serif', M = '"VT323", monospace';
  const LOOKS = {
    yellow:   { name:"Gig yellow", bg:"#FECD04", ink:"#000",    sub:"#000",    acc:"#E0362C", ray:"rgba(0,0,0,.06)",       dot:"rgba(0,0,0,.16)",       tk:"#F6F4EE", tkInk:"#000", head:"#000", headInk:"#FECD04", rec:"#000", lab:"#E0362C", strip:"#000", stripInk:"#FECD04", cut:"#FECD04" },
    midnight: { name:"Midnight",   bg:"#0F0E0D", ink:"#E9E8E4", sub:"#A39E93", acc:"#E0362C", ray:"rgba(255,255,255,.04)", dot:"rgba(254,205,4,.16)",   tk:"#1A1917", tkInk:"#E9E8E4", head:"#FECD04", headInk:"#000", rec:"#151413", lab:"#FECD04", strip:"#FECD04", stripInk:"#000", cut:"#0F0E0D" },
    cherry:   { name:"Cherry",     bg:"#E0362C", ink:"#000",    sub:"#000",    acc:"#FECD04", ray:"rgba(0,0,0,.08)",       dot:"rgba(0,0,0,.2)",        tk:"#F6F4EE", tkInk:"#000", head:"#000", headInk:"#FECD04", rec:"#000", lab:"#FECD04", strip:"#000", stripInk:"#FECD04", cut:"#E0362C" }
  };
  const HEADLINES = { onlist:["I'M ON THE", "GUEST LIST"], early:["EARLY ACCESS", "SECURED"], drop:["SEE YOU AT", "THE DROP"], first:["FIRST IN", "LINE"] };
  const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  let logoP = null;
  function rnd(seed){ let h = 2166136261; for(const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296); }
  async function fonts(){ try { await Promise.all(['400 100px "Bowlby One"', '800 40px "Bricolage Grotesque"', '400 40px "VT323"'].map(f => document.fonts.load(f))); } catch(_) {} }

  async function draw(p, o = {}){
    await fonts(); logoP = logoP || loadImg("logo.webp"); const logo = await logoP;
    const L = LOOKS[o.look] || LOOKS.yellow, story = (o.fmt || "story") === "story";
    const W = 1080, H = story ? 1920 : 1350, cv = o.canvas || document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d"), r = rnd(p.code); x.textBaseline = "alphabetic"; x.textAlign = "left";
    const sy = v => story ? v : v * 0.703;            /* squeeze vertical layout for the 4:5 post */
    /* background: colour, sunburst, halftone */
    x.fillStyle = L.bg; x.fillRect(0, 0, W, H);
    x.save(); x.translate(W * .82, sy(360)); x.fillStyle = L.ray;
    for(let i = 0; i < 32; i += 2){ x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 2800, i * Math.PI / 16, (i + 1) * Math.PI / 16); x.closePath(); x.fill(); } x.restore();
    x.fillStyle = L.dot;
    for(let yy = H * .55; yy < H; yy += 22) for(let xx = 0; xx < W * .6; xx += 22){ const rr = Math.max(0, 7 * (1 - Math.hypot(xx, H - yy) / (W * .8))); if(rr > .4){ x.beginPath(); x.arc(xx, yy, rr, 0, 7); x.fill(); } }
    /* marquee strip */
    x.fillStyle = L.strip; x.fillRect(0, 0, W, 72); x.fillStyle = L.stripInk; x.font = `44px ${M}`; x.textBaseline = "middle";
    let sx = -20; const t = "GUEST LIST ✦ EARLY ACCESS ✦ GIGEKA ✦ "; while(sx < W){ x.fillText(t, sx, 38); sx += x.measureText(t).width; } x.textBaseline = "alphabetic";
    /* vinyl with logo label */
    /* the 4:5 post is shorter, so the record shrinks and sits below the marquee strip */
    const cx = W * .8, R = story ? 290 : 190, cy = story ? 380 : 72 + 34 + R;
    x.save(); x.shadowColor = "rgba(0,0,0,.35)"; x.shadowOffsetX = 14; x.shadowOffsetY = 14; x.fillStyle = L.rec; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); x.restore();
    if(o.look === "midnight"){ x.strokeStyle = "rgba(233,232,228,.25)"; x.lineWidth = 5; x.beginPath(); x.arc(cx, cy, R - 2, 0, 7); x.stroke(); }
    x.strokeStyle = "rgba(255,255,255,.07)"; x.lineWidth = 2; for(let k = R * .38; k < R - 6; k += 9){ x.beginPath(); x.arc(cx, cy, k, 0, 7); x.stroke(); }
    x.strokeStyle = "rgba(255,255,255,.14)"; x.lineWidth = 14; x.beginPath(); x.arc(cx, cy, R * .72, -2.4, -1.75); x.stroke(); x.beginPath(); x.arc(cx, cy, R * .72, .75, 1.4); x.stroke();
    x.fillStyle = L.lab; x.beginPath(); x.arc(cx, cy, R * .35, 0, 7); x.fill(); x.strokeStyle = "#000"; x.lineWidth = 6; x.stroke();
    if(logo){ const lw = R * .52, lh = lw * logo.height / logo.width; x.drawImage(logo, cx - lw / 2, cy - lh / 2, lw, lh); }
    /* headline */
    const hl = HEADLINES[o.headline] || HEADLINES.onlist, hs = story ? 140 : 112;
    x.save(); x.translate(70, sy(story ? 820 : 760)); x.rotate(-.035); x.font = `${hs}px ${D}`;
    let fit = hs; while(Math.max(...hl.map(l => x.measureText(l).width)) > W - 150 && fit > 60){ fit -= 4; x.font = `${fit}px ${D}`; }
    hl.forEach((l, i) => { x.fillStyle = L.acc; x.fillText(l, 9, i * fit + 9); x.fillStyle = L.ink; x.fillText(l, 0, i * fit); });
    x.restore();
    /* ticket */
    const tx = 70, tw = W - 140, ty = story ? 1080 : 820, th = story ? 600 : 400, hh = story ? 140 : 110;
    x.save(); x.shadowColor = "rgba(0,0,0,.45)"; x.shadowOffsetX = 16; x.shadowOffsetY = 16; x.fillStyle = L.tk; x.beginPath(); x.roundRect(tx, ty, tw, th, 28); x.fill(); x.restore();
    x.strokeStyle = o.look === "midnight" ? "#3A3833" : "#000"; x.lineWidth = 5; x.beginPath(); x.roundRect(tx, ty, tw, th, 28); x.stroke();
    x.fillStyle = L.head; x.beginPath(); x.roundRect(tx, ty, tw, hh, [28, 28, 0, 0]); x.fill();
    x.fillStyle = L.headInk; x.font = `38px ${M}`; x.fillText("ADMIT ONE ✦ EARLY ACCESS", tx + 40, ty + hh * .42); x.font = `${story ? 60 : 50}px ${D}`; x.fillText("GIGEKA", tx + 40, ty + hh * .86);
    x.textAlign = "right"; x.font = `38px ${M}`; x.fillText("NO.", tx + tw - 40, ty + hh * .42); x.font = `${story ? 66 : 54}px ${D}`; x.fillText(p.no, tx + tw - 40, ty + hh * .88); x.textAlign = "left";
    x.fillStyle = L.cut; [tx, tx + tw].forEach(cx2 => { x.beginPath(); x.arc(cx2, ty + hh, 28, 0, 7); x.fill(); });
    x.strokeStyle = o.look === "midnight" ? "#3A3833" : "#000"; x.setLineDash([16, 12]); x.lineWidth = 4; x.beginPath(); x.moveTo(tx + 44, ty + hh + 2); x.lineTo(tx + tw - 44, ty + hh + 2); x.stroke(); x.setLineDash([]);
    x.fillStyle = L.tkInk; x.textAlign = "center";
    const bodyTop = ty + hh, bodyH = th - hh;
    x.font = `42px ${M}`; x.globalAlpha = .7; x.fillText("YOU'RE GUEST NO.", W / 2, bodyTop + bodyH * .17); x.globalAlpha = 1;
    x.font = `${story ? 200 : 140}px ${D}`; if(o.look === "midnight") x.fillStyle = "#FECD04"; x.fillText(p.no, W / 2, bodyTop + bodyH * (story ? .55 : .55)); x.fillStyle = L.tkInk;
    let size = story ? 68 : 54; x.font = `${size}px ${D}`; const nm = p.name.toUpperCase(); while(x.measureText(nm).width > tw - 100 && size > 30){ size -= 4; x.font = `${size}px ${D}`; }
    x.fillText(nm, W / 2, bodyTop + bodyH * .76);
    const tag = (o.showCity === false ? p.roleShort : p.role).toUpperCase();
    x.font = `800 ${story ? 32 : 28}px ${B}`; const tw2 = x.measureText(tag).width + 56, tagY = bodyTop + bodyH * .84;
    x.fillStyle = o.look === "midnight" ? "#FECD04" : "#000"; x.beginPath(); x.roundRect(W / 2 - tw2 / 2, tagY, tw2, story ? 52 : 46, 26); x.fill();
    x.fillStyle = o.look === "midnight" ? "#000" : "#FECD04"; x.fillText(tag, W / 2, tagY + (story ? 36 : 32));
    /* barcode, invite code, link */
    const by = story ? 1730 : 1250; x.fillStyle = L.ink; let bx = 210; while(bx < W - 210){ const w = 3 + Math.floor(r() * 8); if(r() > .3) x.fillRect(bx, by, w, story ? 70 : 34); bx += w + 4; }
    x.font = `${story ? 38 : 32}px ${M}`; x.fillText(p.code.toUpperCase(), W / 2, by + (story ? 108 : 66));
    if(story){ x.font = `800 34px ${B}`; x.fillText("Join me: " + p.site.replace(/^https?:\/\//, "").replace(/\/$/, ""), W / 2, 1890); }
    x.textAlign = "left";
    return cv;
  }

  function confetti(){
    if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cv = document.createElement("canvas"); cv.className = "confetti"; cv.width = innerWidth; cv.height = innerHeight; document.body.appendChild(cv);
    const x = cv.getContext("2d"), cols = ["#FECD04", "#E0362C", "#E9E8E4", "#FECD04"];
    const bits = Array.from({ length: 140 }, () => ({ x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight * .45, vx: (Math.random() - .5) * 16, vy: -Math.random() * 16 - 6, s: 6 + Math.random() * 8, a: Math.random() * 6, va: (Math.random() - .5) * .3, c: cols[Math.floor(Math.random() * cols.length)] }));
    let f = 0; (function tick(){ x.clearRect(0, 0, cv.width, cv.height);
      bits.forEach(b => { b.vy += .45; b.x += b.vx; b.y += b.vy; b.a += b.va; x.save(); x.translate(b.x, b.y); x.rotate(b.a); x.fillStyle = b.c; x.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); x.restore(); });
      if(++f < 140) requestAnimationFrame(tick); else cv.remove(); })();
  }
  return { draw, confetti, LOOKS, HEADLINES };
})();
