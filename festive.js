/* GigEka Christmas edition: snow, stage string lights, a Santa hat, snow caps and a Christmas track.
   TO TURN IT OFF: set FESTIVE to false. It also switches itself off after OFF_AFTER.
   Preview either way with ?xmas=1 or ?xmas=0. */
(() => {
  const FESTIVE = true;
  const OFF_AFTER = new Date("2027-01-07T00:00:00+05:30");

  const q = new URLSearchParams(location.search).get("xmas");
  if (q === "0" || (q !== "1" && (!FESTIVE || Date.now() >= OFF_AFTER))) return;

  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add("xmas");
  window.GIGEKA_TRACK = "music-xmas.mp3";      // the record plays this instead of music.mp3 (made by scripts/make-xmas-track.mjs)

  const cap = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 26' preserveAspectRatio='none'%3E%3Cpath d='M2 12C6 2 20 4 30 5C46 0 60 6 76 5C92 1 108 7 124 4C142 0 158 7 174 4C188 2 198 5 198 12C196 17 190 14 186 13C181 13 182 23 176 23C170 23 172 14 164 13C152 11 146 16 134 14C124 13 126 19 120 19C114 19 116 12 106 12C90 11 84 17 68 14C60 13 61 25 54 25C47 25 49 14 40 13C28 11 22 17 14 14C8 12 3 18 2 12Z' fill='%23fff' stroke='%23121110' stroke-width='2' vector-effect='non-scaling-stroke'/%3E%3C/svg%3E\")";

  const style = document.createElement("style");
  style.textContent = `
  .xsnow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40}
  .xlights{position:absolute;left:0;top:56px;width:100%;height:46px;pointer-events:none;z-index:5;overflow:visible}
  .xlights .bulb{animation:xtwinkle 1.8s ease-in-out infinite}
  @keyframes xtwinkle{50%{opacity:.45}}
  .xmas .top{padding-top:38px}
  .xmas .badge{position:relative}
  .xhat{position:absolute;width:62%;left:-19%;top:-25%;transform:rotate(-22deg);pointer-events:none;filter:drop-shadow(3px 3px 0 rgba(0,0,0,.3))}
  .xmas h1 .cook{position:relative}
  .xmas h1 .cook::before,.xmas .ticket::before{content:"";position:absolute;left:-7px;right:-7px;top:-.17em;height:.3em;background:${cap} center/100% 100% no-repeat;pointer-events:none}
  .xmas .ticket{position:relative}
  .xmas .ticket::before{top:-13px;height:24px;left:-8px;right:-8px}
  @media (min-width:821px) and (min-height:521px) and (min-aspect-ratio:1/1){.xmas .top{padding-top:clamp(28px,4.2vh,46px)}.xmas main{padding-top:1vh;padding-bottom:1.2vh;gap:clamp(12px,2.8vh,44px)}}
  @media not all and (min-width:821px) and (min-height:521px) and (min-aspect-ratio:1/1){
    .xlights{top:44px;height:34px}.xmas .top{padding-top:34px}
    .xmas h1,.xmas .ticket{position:relative}
  }
  @media (prefers-reduced-motion:reduce){.xlights .bulb{animation:none}}`;
  document.head.appendChild(style);

  /* ticker and sticker join in */
  const track = document.getElementById("track");
  if (track) track.innerHTML = "<span>GIGEKA</span><b>✦</b><span>MERRY CHRISTMAS</span><b>✦</b><span>INVITE ONLY</span><b>✦</b><span>STAY TUNED</span><b>✦</b>".repeat(8);
  const sticker = document.querySelector(".sticker .c");
  if (sticker) sticker.innerHTML = reduce ? "SPIN<br>ME!" : "SPIN<br>FOR<br>SNOW!";

  /* Santa hat on the logo badge */
  const badge = document.querySelector(".badge");
  if (badge) badge.insertAdjacentHTML("beforeend",
    `<svg class="xhat" viewBox="0 0 100 82" aria-hidden="true">
      <path d="M14 64C18 28 44 8 68 12C86 15 92 30 90 44C82 34 76 32 70 34C74 46 76 56 78 64Z" fill="#E0362C" stroke="#121110" stroke-width="4" stroke-linejoin="round"/>
      <rect x="7" y="58" width="78" height="18" rx="9" fill="#fff" stroke="#121110" stroke-width="4"/>
      <circle cx="90" cy="47" r="9" fill="#fff" stroke="#121110" stroke-width="4"/>
    </svg>`);

  /* string lights under the ticker */
  const NS = "http://www.w3.org/2000/svg";
  const lights = document.createElementNS(NS, "svg");
  lights.setAttribute("class", "xlights");
  lights.setAttribute("aria-hidden", "true");
  document.body.appendChild(lights);
  function hang() {
    const w = root.clientWidth, small = w < 700, span = small ? 120 : 190, n = Math.ceil(w / span), s = w / n;
    const drop = small ? 14 : 22, colours = ["#FECD04", "#E0362C", "#F4F1E8", "#2E9E5B"];
    let wire = "M0 1", bulbs = "", k = 0;
    for (let i = 0; i < n; i++) {
      wire += ` Q${(i + .5) * s} ${drop * 2} ${(i + 1) * s} 1`;
      for (const t of [.2, .5, .8]) {
        const x = (i + t) * s, y = 2 * t * (1 - t) * drop * 2 + 1 * (1 - 2 * t * (1 - t)), c = colours[k % 4];
        bulbs += `<g transform="translate(${x} ${y}) scale(${small ? .75 : 1})"><g class="bulb" style="animation-delay:${-(k % 5) * .36}s">
          <circle cy="11" r="11" fill="${c}" opacity=".22"/><ellipse cy="11" rx="5" ry="7.5" fill="${c}" stroke="#0b0b0b" stroke-width="1.8"/></g>
          <rect x="-3.5" y="-1" width="7" height="6" rx="1.5" fill="#0b0b0b"/></g>`;
        k++;
      }
    }
    lights.innerHTML = `<path d="${wire}" fill="none" stroke="#0b0b0b" stroke-width="2.6"/>${bulbs}`;
  }
  hang();

  /* snow; spinning the record whips it into a blizzard */
  let resized = () => hang();
  if (!reduce) {
    const canvas = document.createElement("canvas");
    canvas.className = "xsnow";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, flakes = [], wind = 0, gust = 0, last = performance.now();
    const flake = (anywhere) => {
      const depth = Math.random();
      return { x: Math.random() * W, y: anywhere ? Math.random() * H : -12, r: 1 + depth * 2.8, v: .02 + depth * .05,
        phase: Math.random() * 6.28, star: Math.random() < .07, spin: Math.random() * 6.28 };
    };
    const size = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = innerWidth; H = innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const want = Math.min(170, Math.round(W * H / 9000));
      flakes = Array.from({ length: want }, () => flake(true));
    };
    size();
    resized = () => { hang(); size(); };

    const draw = (now) => {
      requestAnimationFrame(draw);
      const dt = Math.min(50, now - last); last = now;
      if (root.classList.contains("gl-open")) return;           // the guest list covers the page
      // `vel` and `IDLE` belong to the record on the page: degrees per millisecond
      const spin = typeof vel === "number" ? vel - (typeof IDLE === "number" ? IDLE : .2) : 0;
      const target = Math.abs(spin) > .12 ? Math.max(-3, Math.min(3, spin)) : 0;
      wind += (target - wind) * (1 - Math.pow(.996, dt));
      gust = Math.min(1, Math.abs(wind) / 2);
      const light = root.dataset.theme === "light";
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = light ? "#8FA9BD" : "#fff";
      ctx.strokeStyle = light ? "#C9971A" : "#FECD04";
      for (const f of flakes) {
        f.phase += dt * .0012; f.spin += dt * .001;
        f.y += f.v * dt * (1 + gust * 1.6);
        f.x += (Math.sin(f.phase) * .012 + wind * .09 * (.4 + f.r / 3.8)) * dt;
        if (f.y > H + 12) Object.assign(f, flake(false));
        if (f.x > W + 12) f.x = -10; else if (f.x < -12) f.x = W + 10;
        ctx.globalAlpha = .35 + f.r / 7;
        if (f.star) {                                            // the odd four-point star, like the ✦ in the ticker
          const s = f.r * 2.4;
          ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.spin); ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.moveTo(0, -s); ctx.lineTo(0, s); ctx.stroke(); ctx.restore();
        } else {
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.29); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };
    requestAnimationFrame(draw);
  }
  let timer;
  addEventListener("resize", () => { clearTimeout(timer); timer = setTimeout(resized, 150); });
})();
