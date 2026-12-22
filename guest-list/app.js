/* GigEka guest list: join the list, show the guest pass, share an invite link.
   Talks to /api/join, /api/count and /api/pass. ?ref=CODE credits a friend; ?pass=CODE reopens your pass. */
(() => {
  const C = window.GL_CONFIG || {};
  const API = (C.api || "/api").replace(/\/$/, ""), SITE = (C.siteUrl || location.origin).replace(/\/$/, "");
  const demo = !!C.demo;
  const $ = id => document.getElementById(id);
  const form = $("form"), out = $("out");
  const qs = new URLSearchParams(location.search);
  const code8 = v => (v || "").toLowerCase().replace(/[^a-f0-9]/g, "").slice(0, 8);
  const ref = code8(qs.get("ref")), passCode = code8(qs.get("pass"));
  if (qs.get("embed") === "1"){
    document.documentElement.classList.add("embed");
    /* inside the gigeka.lk overlay: Esc closes it (unless the pass studio is open) */
    addEventListener("keydown", e => { if(e.key === "Escape" && !document.querySelector("dialog[open]") && parent !== window) parent.postMessage({ gl:"close" }, location.origin); });
  }
  const ROLES = {
    artist:{ label:"Artist", name:"Name or act name", cat:"What do you perform?", opts:["Band","DJ","Singer","Rapper","Musician","Dancers","Cultural performers","Host / MC","Comedian","Other"] },
    crew:{ label:"Crew", name:"Name or company", cat:"What do you do?", opts:["Sound","Lighting","Photography","Videography","Stage & setup","Decor","Other"] },
    venue:{ label:"Venue", name:"Venue name", cat:"Type of venue", opts:["Hotel","Hall","Club & bar","Restaurant / café","Outdoor / garden","Beach","Other"] },
    organizer:{ label:"Organizer", name:"Your name", cat:"What do you plan?", opts:["Weddings","Corporate events","Parties","Concerts & festivals","Campus events","Cultural events","Other"] }
  };
  $("yr").textContent = new Date().getFullYear();
  if(C.instagram){ $("ig").href = "https://instagram.com/" + C.instagram; $("ig").textContent = "@" + C.instagram + " on Instagram"; }
  $("previewNote").hidden = !demo;

  function setRole(r){
    const R = ROLES[r]; $("nameLbl").textContent = R.name; $("catLbl").textContent = R.cat;
    $("catBox").hidden = !R.opts.length; $("catOther").hidden = true; $("catOther").value = "";
    $("catChips").innerHTML = R.opts.map(o => `<label><input type="radio" name="category" value="${o}"><span>${o}</span></label>`).join("");
  }
  form.addEventListener("change", e => { if(e.target.name === "role") setRole(e.target.value);
    if(e.target.name === "category"){ const o = e.target.value === "Other"; $("catOther").hidden = !o; if(o) $("catOther").focus(); } });
  setRole("artist");

  async function api(path, body){
    const r = await fetch(API + path, body ? { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(body) } : {});
    let d = {}; try { d = await r.json(); } catch(_) {}
    if(!r.ok){ const e = new Error(d.error || `Request failed (${r.status})`); e.field = d.field; e.status = r.status; throw e; }
    return d;
  }

  /* live counter */
  async function count(){
    let n = 0;
    try {
      if(demo) n = (JSON.parse(localStorage.getItem("gl-demo") || "[]")).length;
      else n = (await api("/count")).total || 0;
    } catch(_) {}
    if(n >= 10){ $("count").hidden = false; $("countText").textContent = `${n.toLocaleString("en-US")} on the list`; }
  }
  count();

  /* Cloudflare Turnstile bot check (only when a site key is set) */
  let tsWidget = null;
  if(C.turnstileSiteKey && !demo){
    window.glTurnstileReady = () => {
      $("ts").hidden = false;
      tsWidget = window.turnstile.render("#ts", { sitekey:C.turnstileSiteKey, theme:"dark", size:"flexible", action:"join" });
    };
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=glTurnstileReady&render=explicit"; s.async = true; s.defer = true;
    document.head.appendChild(s);
  }
  const tsToken = () => (tsWidget !== null && window.turnstile) ? window.turnstile.getResponse(tsWidget) : "";
  const tsReset = () => { if(tsWidget !== null && window.turnstile) window.turnstile.reset(tsWidget); };

  const valid = e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
  form.addEventListener("input", e => { e.target.removeAttribute("aria-invalid");
    if(e.target.name === "name"){ const v = e.target.value.trim(), el = $("admitName"); el.textContent = v || "your name here"; el.classList.toggle("empty", !v); } });
  $("admitName").classList.add("empty");
  form.addEventListener("submit", async e => {
    e.preventDefault(); out.textContent = "";
    const f = Object.fromEntries(new FormData(form));
    f.category = f.category === "Other" ? ((f.catOther || "").trim().slice(0, 40) || "Other") : (f.category || "");
    if(f.website) return;                       /* bots fill the hidden field */
    const bad = !f.name.trim() ? form.name : !valid(f.email.trim()) ? form.email : null;
    if(bad){ bad.setAttribute("aria-invalid", "true"); bad.focus(); out.textContent = bad === form.name ? "Add your name." : "Check your email address."; return; }
    if(!form.consent.checked){ form.consent.focus(); out.textContent = "Tick the box so we can store your details."; return; }
    const token = tsToken();
    if(tsWidget !== null && !token){ out.textContent = "One moment: we're checking you're human. Try again in a second."; return; }
    const btn = $("go"); btn.disabled = true; btn.textContent = "Adding you…";
    try {
      let g;
      if(!demo){
        g = await api("/join", { name:f.name.trim(), email:f.email.trim(), role:f.role, city:(f.city||"").trim(), category:f.category,
          whatsapp:(f.whatsapp||"").trim(), instagram:(f.instagram||"").trim(), ref, consent:true, updates:!!form.updates.checked,
          website:f.website || "", turnstile:token });
      } else {
        const list = JSON.parse(localStorage.getItem("gl-demo") || "[]");
        let d = list.find(x => x.email === f.email.trim().toLowerCase());
        if(!d){ d = { email:f.email.trim().toLowerCase(), code:Math.random().toString(16).slice(2, 10).padEnd(8, "0"), ref }; list.push(d); localStorage.setItem("gl-demo", JSON.stringify(list)); }
        g = { guest_no:list.indexOf(d) + 1, ref_code:d.code, invited:list.filter(x => x.ref === d.code).length, total:list.length, is_new:true,
              name:f.name.trim(), role:f.role, category:f.category, city:(f.city||"").trim() };
      }
      showPass(g, { celebrate:true, emailed:g.email_sent });
    } catch(x){
      console.error(x);
      const field = x.field && form.elements[x.field];
      if(field && field.setAttribute){ field.setAttribute("aria-invalid", "true"); field.focus(); }
      out.textContent = x.status ? x.message : "Couldn't add you just now. Check your connection and try again.";
      tsReset();
    }
    btn.disabled = false; btn.textContent = "Put me on the list →";
  });

  function showPass(g, o = {}){
    form.hidden = true; const p = $("pass"); p.hidden = false;
    const no = String(g.guest_no).padStart(3, "0"), R = ROLES[g.role] || { label:"Guest" };
    const roleShort = R.label + (g.category ? " · " + g.category : "");
    $("pNo").textContent = no;
    $("pName").textContent = g.name;
    $("pRole").textContent = roleShort + (g.city ? " · " + g.city : "");
    $("pCode").textContent = g.ref_code.toUpperCase();
    document.querySelector(".t-head .stub").innerHTML = `NO.<br>${no}`;
    document.querySelector(".t-head h2").textContent = o.celebrate ? "You're on the list" : "Welcome back";
    const link = `${SITE}/?ref=${g.ref_code}`;
    $("link").value = link;
    const msg = `I'm on the GigEka guest list! Sri Lanka's live scene, all in one place. Join with my link: ${link}`;
    $("wa").href = "https://wa.me/?text=" + encodeURIComponent(msg);
    if(navigator.share){ $("shareBtn").hidden = false; $("shareBtn").onclick = () => navigator.share({ title:"GigEka guest list", text:msg, url:link }).catch(() => {}); }
    $("admit").hidden = true;
    const passData = { no, name:g.name, role:$("pRole").textContent, roleShort, code:g.ref_code, site:SITE };
    $("savePass").onclick = () => studio(passData);
    if(o.celebrate) GLPass.confetti();
    const n = Number(g.invited) || 0;
    $("invited").textContent = (n ? `${n} friend${n === 1 ? " has" : "s have"} joined with your link.` : "Nobody has used your link yet. Be the first to share it!")
      + (o.emailed ? " We've emailed you your pass too." : "");
    p.focus(); p.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block:"center" });
    count();
  }

  /* returning guest: ?pass=CODE from the welcome email */
  if(passCode && !demo){
    api("/pass?code=" + passCode).then(g => showPass(g)).catch(e => { out.textContent = e.status === 404 ? "We couldn't find that pass. Join below to get yours." : "Couldn't load your pass just now."; });
  }

  /* pass studio: live preview with a look, size, headline and city option */
  const opts = { look:"midnight", fmt:"story", headline:"onlist", showCity:true };
  function studio(p){
    const d = $("studio"), cv = $("stCv");
    const paint = () => GLPass.draw(p, { ...opts, canvas:cv });
    const pick = (grp, val) => { opts[grp] = val; d.querySelectorAll(`[data-${grp}]`).forEach(b => b.setAttribute("aria-pressed", b.dataset[grp] === val)); paint(); };
    if(!d.dataset.ready){
      d.dataset.ready = "1";
      d.addEventListener("click", e => {
        const b = e.target.closest("[data-look],[data-fmt],[data-headline]"); if(b){ const k = ["look","fmt","headline"].find(k => k in b.dataset); pick(k, b.dataset[k]); }
        if(e.target.closest("[data-close]") || e.target === d) d.close();
      });
      $("stCity").addEventListener("change", e => { opts.showCity = e.target.checked; paint(); });
      $("stSave").addEventListener("click", () => { const b = $("stSave"); b.disabled = true;
        cv.toBlob(async blob => { const file = `GigEka-guest-${p.no}-${opts.fmt}.png`, fl = new File([blob], file, { type:"image/png" });
          if(navigator.canShare && navigator.canShare({ files:[fl] })){ try { await navigator.share({ files:[fl], title:"GigEka guest list" }); } catch(_) {} }
          else { const a2 = document.createElement("a"); a2.href = URL.createObjectURL(blob); a2.download = file; a2.click(); setTimeout(() => URL.revokeObjectURL(a2.href), 4000); }
          b.disabled = false; }, "image/png"); });
    }
    ["look","fmt","headline"].forEach(k => d.querySelectorAll(`[data-${k}]`).forEach(b => b.setAttribute("aria-pressed", b.dataset[k] === opts[k])));
    $("stCity").checked = opts.showCity;
    $("stSave").textContent = navigator.canShare ? "Share my pass" : "Download PNG";
    paint(); try { d.showModal(); } catch(_) { d.setAttribute("open", ""); }
  }
  $("copy").addEventListener("click", async () => { try { await navigator.clipboard.writeText($("link").value); $("copy").textContent = "Copied!"; } catch(_) { $("link").select(); } setTimeout(() => $("copy").textContent = "Copy", 1800); });
})();
