/* Scratchable vinyl: drag the record to spin it back and forth, with a scratch sound made in the browser. */
(() => {
  const rec = document.querySelector(".record"); if(!rec) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const BASE = still ? 0 : 20;                       /* degrees per second when idle (about 3 rpm, calm) */
  let angle = 0, vel = BASE, dragging = false, lastA = 0, lastT = 0, raf = 0, prev = performance.now();
  rec.style.animation = "none";

  /* sound: looped noise through a band-pass filter, louder and brighter the faster you scratch */
  let ac = null, gain = null, filt = null;
  function audio(){
    if(ac) return;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      for(let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 90));
      const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
      filt = ac.createBiquadFilter(); filt.type = "bandpass"; filt.Q.value = 2.2; filt.frequency.value = 800;
      gain = ac.createGain(); gain.gain.value = 0;
      src.connect(filt).connect(gain).connect(ac.destination); src.start();
    } catch(_) { ac = null; }
  }
  function sound(v){
    if(!ac || !gain) return;
    const s = Math.min(1, Math.abs(v) / 900), t = ac.currentTime;
    gain.gain.setTargetAtTime(dragging ? s * 0.35 : 0, t, 0.03);
    filt.frequency.setTargetAtTime(300 + s * 2600 * (v < 0 ? 0.7 : 1), t, 0.03);
  }

  const centre = () => { const r = rec.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const ang = e => { const [cx, cy] = centre(); return Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI; };

  rec.addEventListener("pointerdown", e => {
    dragging = true; audio(); if(ac && ac.state === "suspended") ac.resume();
    rec.setPointerCapture(e.pointerId); rec.classList.add("scratching");
    lastA = ang(e); lastT = performance.now(); vel = 0; e.preventDefault();
  });
  rec.addEventListener("pointermove", e => {
    if(!dragging) return;
    const a = ang(e), now = performance.now(); let d = a - lastA;
    if(d > 180) d -= 360; if(d < -180) d += 360;
    angle += d; const dt = Math.max(1, now - lastT) / 1000;
    vel = vel * 0.6 + (d / dt) * 0.4; lastA = a; lastT = now; sound(vel);
  });
  const up = () => { if(!dragging) return; dragging = false; rec.classList.remove("scratching"); sound(0); };
  rec.addEventListener("pointerup", up); rec.addEventListener("pointercancel", up);

  function tick(now){
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    if(!dragging){ vel += (BASE - vel) * Math.min(1, dt * 2.2); angle += vel * dt; }
    else if(performance.now() - lastT > 80){ vel *= 0.8; sound(vel); }  /* holding still stops the scratch */
    rec.style.transform = `rotate(${angle}deg)`;
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
  document.addEventListener("visibilitychange", () => { if(document.hidden){ cancelAnimationFrame(raf); } else { prev = performance.now(); raf = requestAnimationFrame(tick); } });
})();
