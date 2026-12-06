/* Scratchable vinyl that plays the GigEka soundtrack (music.mp3).
   Press Play and the record plays it; drag the record to scratch it forwards and backwards.
   If the soundtrack can't load, a small loop made in the browser plays instead. */
(() => {
  const rec = document.querySelector(".record"); if(!rec) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const REF = 20;                                  /* degrees per second = normal playback speed */
  let BASE = still ? 0 : REF;
  let angle = 0, vel = BASE, dragging = false, lastA = 0, lastT = 0, raf = 0, prev = performance.now();
  let playing = false;
  rec.style.animation = "none";

  /* ---------- audio graph ---------- */
  let ac = null, master = null, noiseGain = null, noiseFilt = null, player = null, ready = null, lastRate = null;
  const WORKLET = `class P extends AudioWorkletProcessor{constructor(){super();this.L=null;this.R=null;this.p=0;this.r=0;this.t=0;this.k=.002;
    this.port.onmessage=e=>{const d=e.data;if(d.buf){this.L=d.buf[0];this.R=d.buf[1];}if('rate' in d){this.t=d.rate;this.k=d.k||.002;}}}
    process(_,o){const a=o[0],n=a[0].length;if(!this.L)return true;const L=this.L,R=this.R,len=L.length;
    for(let i=0;i<n;i++){this.r+=(this.t-this.r)*this.k;const i0=Math.floor(this.p),f=this.p-i0,x=((i0%len)+len)%len,y=(x+1)%len;
    a[0][i]=L[x]+(L[y]-L[x])*f;if(a[1])a[1][i]=R[x]+(R[y]-R[x])*f;this.p+=this.r;if(this.p>=len)this.p-=len;else if(this.p<0)this.p+=len;}return true}}
    registerProcessor('vinyl',P);`;

  function initAudio(){
    if(ac) return;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
      /* scratch noise layer */
      const len = ac.sampleRate * 2, nb = ac.createBuffer(1, len, ac.sampleRate), d = nb.getChannelData(0);
      for(let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 90));
      const ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true;
      noiseFilt = ac.createBiquadFilter(); noiseFilt.type = "bandpass"; noiseFilt.Q.value = 1.2; noiseFilt.frequency.value = 800;
      noiseGain = ac.createGain(); noiseGain.gain.value = 0;
      ns.connect(noiseFilt).connect(noiseGain).connect(master); ns.start();
    } catch(_) { ac = null; }
  }
  function scratchNoise(v){
    if(!ac || !noiseGain) return;
    const s = Math.min(1, Math.abs(v) / 900), t = ac.currentTime;
    noiseGain.gain.setTargetAtTime(dragging ? s * (playing ? 0.05 : 0.22) : 0, t, 0.07);
    noiseFilt.frequency.setTargetAtTime(400 + s * 1800 * (v < 0 ? 0.75 : 1), t, 0.07);
  }

  /* ---------- the original loop: 8 bars of mellow lo-fi at 88 BPM ---------- */
  async function renderLoop(sr){
    const bpm = 88, beat = 60 / bpm, bars = 8, secs = bars * 4 * beat, N = Math.ceil(secs * sr);
    const oc = new OfflineAudioContext(2, N, sr);
    const out = oc.createGain(); out.gain.value = 0.58;
    const warm = oc.createBiquadFilter(); warm.type = "lowpass"; warm.frequency.value = 7000;
    out.connect(warm).connect(oc.destination);
    const noise = (() => { const b = oc.createBuffer(1, sr, sr), d = b.getChannelData(0); for(let i = 0; i < sr; i++) d[i] = Math.random() * 2 - 1; return b; })();
    const swing = (i) => (i % 2 ? beat * 0.5 * 1.16 : 0);           /* swung 8ths */
    const at = (bar, b8) => (bar * 4 + Math.floor(b8 / 2)) * beat + (b8 % 2 ? beat * 0.5 : 0) + (b8 % 2 ? beat * 0.08 : 0);
    function kick(t){ const o = oc.createOscillator(), g = oc.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .14);
      g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(.001, t + .42); o.connect(g).connect(out); o.start(t); o.stop(t + .45); }
    function snare(t){ const s = oc.createBufferSource(); s.buffer = noise; const f = oc.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1900; f.Q.value = .8;
      const g = oc.createGain(); g.gain.setValueAtTime(.42, t); g.gain.exponentialRampToValueAtTime(.001, t + .22); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + .25);
      const o = oc.createOscillator(), og = oc.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(190, t); og.gain.setValueAtTime(.25, t); og.gain.exponentialRampToValueAtTime(.001, t + .1); o.connect(og).connect(out); o.start(t); o.stop(t + .12); }
    function hat(t, v){ const s = oc.createBufferSource(); s.buffer = noise; const f = oc.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 8000;
      const g = oc.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .05); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + .06); }
    function keys(t, freqs, dur){ freqs.forEach((fq, i) => { [0, 4].forEach(det => { const o = oc.createOscillator(), g = oc.createGain(), lp = oc.createBiquadFilter();
      o.type = det ? "triangle" : "sine"; o.frequency.value = fq; o.detune.value = det ? 6 : -4; lp.type = "lowpass"; lp.frequency.value = 2200;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.055, t + .02 + i * .012); g.gain.exponentialRampToValueAtTime(.018, t + dur * .6); g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(lp).connect(g).connect(out); o.start(t); o.stop(t + dur + .05); }); }); }
    function bass(t, fq, dur){ const o = oc.createOscillator(), g = oc.createGain(); o.type = "sine"; o.frequency.value = fq;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.42, t + .015); g.gain.setValueAtTime(.38, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02); }
    function pluck(t, fq){ const o = oc.createOscillator(), g = oc.createGain(); o.type = "square"; o.frequency.value = fq; const lp = oc.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1400;
      g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); o.connect(lp).connect(g).connect(out); o.start(t); o.stop(t + .4); }
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    /* Fmaj9 – Em7 – Dm9 – Cmaj7 (two bars each) */
    const prog = [[53, [65, 69, 72, 76, 79]], [52, [64, 67, 71, 74]], [50, [62, 65, 69, 72, 76]], [48, [60, 64, 67, 71]]];
    const melody = [76, 79, 77, 76, 74, 72, 74, 76, 77, 76, 74, 72, 71, 72, 74, 72];
    for(let bar = 0; bar < bars; bar++){
      const [root, chord] = prog[Math.floor(bar / 2) % 4], b0 = bar * 4 * beat;
      if(bar % 2 === 0) keys(b0, chord.map(hz), 8 * beat - .05);
      bass(b0, hz(root - 12), beat * 1.5); bass(b0 + beat * 1.75, hz(root - 12), beat * .5); bass(b0 + beat * 2.5, hz(root - 5), beat * 1.3);
      kick(b0); kick(at(bar, 5)); if(bar % 2) kick(at(bar, 7) - .02);
      snare(b0 + beat); snare(b0 + beat * 3);
      for(let i = 0; i < 8; i++) hat(at(bar, i), i % 2 ? .1 : .16);
      if(bar >= 4){ [0, 3, 5, 6].forEach((s, j) => pluck(at(bar, s), hz(melody[(bar * 4 + j) % melody.length]))); }
    }
    /* vinyl crackle across the loop */
    const cr = oc.createBuffer(1, N, sr), cd = cr.getChannelData(0);
    for(let i = 0; i < N; i++){ cd[i] = (Math.random() * 2 - 1) * .006; if(Math.random() < .00035) cd[i] += (Math.random() * 2 - 1) * .35; }
    const cs = oc.createBufferSource(); cs.buffer = cr; cs.connect(oc.destination); cs.start(0);
    void swing;
    return oc.startRendering();
  }

  async function initPlayer(){
    if(ready) return ready;
    ready = (async () => {
      initAudio(); if(!ac || !ac.audioWorklet) throw new Error("no worklet");
      const url = URL.createObjectURL(new Blob([WORKLET], { type:"application/javascript" }));
      await ac.audioWorklet.addModule(url); URL.revokeObjectURL(url);
      /* the GigEka soundtrack (music.mp3); falls back to the built-in loop if it can't load */
      let buf;
      try { const r = await fetch("music.mp3"); if(!r.ok) throw new Error(r.status); buf = await ac.decodeAudioData(await r.arrayBuffer()); }
      catch(_) { buf = await renderLoop(ac.sampleRate); }
      player = new AudioWorkletNode(ac, "vinyl", { numberOfInputs:0, outputChannelCount:[2] });
      player.port.postMessage({ buf:[buf.getChannelData(0), buf.numberOfChannels > 1 ? buf.getChannelData(1) : buf.getChannelData(0)] });
      player.connect(master);
    })();
    return ready;
  }
  function setRate(r, k){ if(!player) return; if(lastRate !== null && Math.abs(r - lastRate) < 0.01 && !k) return; lastRate = r; player.port.postMessage({ rate:r, k }); }

  /* ---------- play button ---------- */
  const btn = document.getElementById("playBtn");
  async function toggle(){
    if(!btn) return;
    if(!playing){
      btn.disabled = true; btn.classList.add("loading");
      try { initAudio(); if(ac.state === "suspended") await ac.resume(); await initPlayer(); } catch(x){ console.warn(x); btn.disabled = false; btn.classList.remove("loading"); btn.querySelector("span").textContent = "Audio not supported"; return; }
      playing = true; BASE = REF; setRate(1, 0.00012);            /* spin up like a turntable */
      btn.disabled = false; btn.classList.remove("loading"); btn.classList.add("on"); btn.setAttribute("aria-pressed", "true"); btn.querySelector("span").textContent = "Pause the record";
    } else {
      playing = false; BASE = still ? 0 : REF; setRate(0, 0.00008);   /* power down */
      btn.classList.remove("on"); btn.setAttribute("aria-pressed", "false"); btn.querySelector("span").textContent = "Play the record";
    }
  }
  btn && btn.addEventListener("click", toggle);

  /* ---------- scratching ---------- */
  const centre = () => { const r = rec.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const ang = e => { const [cx, cy] = centre(); return Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI; };
  rec.addEventListener("pointerdown", e => {
    dragging = true; initAudio(); if(ac && ac.state === "suspended") ac.resume();
    rec.setPointerCapture(e.pointerId); rec.classList.add("scratching");
    lastA = ang(e); lastT = performance.now(); vel = 0; e.preventDefault();
  });
  rec.addEventListener("pointermove", e => {
    if(!dragging) return;
    const a = ang(e), now = performance.now(); let d = a - lastA;
    if(d > 180) d -= 360; if(d < -180) d += 360;
    angle += d; const dt = Math.max(1, now - lastT) / 1000;
    vel = vel * 0.8 + (d / dt) * 0.2; lastA = a; lastT = now; scratchNoise(vel);
    if(playing) setRate(Math.max(-4, Math.min(4, vel / REF)), 0.006);
  });
  const up = () => { if(!dragging) return; dragging = false; rec.classList.remove("scratching"); scratchNoise(0); };
  rec.addEventListener("pointerup", up); rec.addEventListener("pointercancel", up);

  function tick(now){
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    if(!dragging){ vel += (BASE - vel) * Math.min(1, dt * 1.6); angle += vel * dt; if(playing) setRate(vel / REF, 0.004); }
    else if(performance.now() - lastT > 110){ vel *= 0.9; scratchNoise(vel); if(playing) setRate(vel / REF, 0.006); }
    rec.style.transform = `rotate(${angle}deg)`;
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
  document.addEventListener("visibilitychange", () => { if(document.hidden){ cancelAnimationFrame(raf); } else { prev = performance.now(); raf = requestAnimationFrame(tick); } });
})();
