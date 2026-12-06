/* GigEka guest list: join the list, show the guest pass, share an invite link. */
(() => {
  const C = window.GL_CONFIG || {};
  const live = !!(C.supabaseUrl && C.supabaseKey && window.supabase);
  const sb = live ? window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth:{ persistSession:false } }) : null;
  const $ = id => document.getElementById(id);
  const form = $("form"), out = $("out");
  const ref = (new URLSearchParams(location.search).get("ref") || "").replace(/[^a-z0-9]/gi, "").slice(0, 8);
  const ROLES = {
    artist:{ label:"Artist", name:"Name or act name", cat:"What do you perform?", opts:["Band","DJ","Singer","Rapper","Musician","Dancers","Cultural performers","Host / MC","Comedian","Other"] },
    crew:{ label:"Crew", name:"Name or company", cat:"What do you do?", opts:["Sound","Lighting","Photography","Videography","Stage & setup","Decor","Other"] },
    venue:{ label:"Venue", name:"Venue name", cat:"Type of venue", opts:["Hotel","Hall","Club & bar","Restaurant / café","Outdoor / garden","Beach","Other"] },
    organizer:{ label:"Organizer", name:"Your name", cat:"What do you plan?", opts:["Weddings","Corporate events","Parties","Concerts & festivals","Campus events","Cultural events","Other"] },
    fan:{ label:"Fan", name:"Your name", cat:"", opts:[] }
  };
  $("yr").textContent = new Date().getFullYear();
  if(C.instagram){ $("ig").href = "https://instagram.com/" + C.instagram; $("ig").textContent = "@" + C.instagram + " on Instagram"; }
  if(C.contactEmail && $("mail")){ $("mail").href = "mailto:" + C.contactEmail; $("mail").textContent = C.contactEmail; }
  $("previewNote").hidden = live;

  function setRole(r){
    const R = ROLES[r]; $("nameLbl").textContent = R.name; $("catLbl").textContent = R.cat;
    $("catBox").hidden = !R.opts.length; $("catOther").hidden = true; $("catOther").value = "";
    $("catChips").innerHTML = R.opts.map(o => `<label><input type="radio" name="category" value="${o}"><span>${o}</span></label>`).join("");
  }
  form.addEventListener("change", e => { if(e.target.name === "role") setRole(e.target.value);
    if(e.target.name === "category"){ const o = e.target.value === "Other"; $("catOther").hidden = !o; if(o) $("catOther").focus(); } });
  setRole("artist");

  /* live counter */
  async function count(){
    let n = 0;
    try {
      if(live){ const { data } = await sb.rpc("guest_list_count"); n = data && data[0] ? data[0].total : 0; }
      else n = (JSON.parse(localStorage.getItem("gl-demo") || "[]")).length;
    } catch(_) {}
    if(n >= 10){ $("count").hidden = false; $("countText").textContent = `${n.toLocaleString("en-US")} on the list`; }
  }
  count();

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
    const btn = $("go"); btn.disabled = true; btn.textContent = "Adding you…";
    try {
      let res;
      if(live){
        const { data, error } = await sb.rpc("join_guest_list", { p_name:f.name.trim(), p_email:f.email.trim(), p_role:f.role, p_city:(f.city||"").trim(), p_category:f.category||"",
          p_whatsapp:(f.whatsapp||"").trim(), p_instagram:(f.instagram||"").trim(), p_ref:ref, p_updates:!!form.updates.checked });
        if(error) throw error; res = data[0];
      } else {
        const list = JSON.parse(localStorage.getItem("gl-demo") || "[]");
        let g = list.find(x => x.email === f.email.trim().toLowerCase());
        if(!g){ g = { email:f.email.trim().toLowerCase(), code:Math.random().toString(36).slice(2, 10), ref }; list.push(g); localStorage.setItem("gl-demo", JSON.stringify(list)); }
        res = { guest_no:list.indexOf(g) + 1, ref_code:g.code, invited:list.filter(x => x.ref === g.code).length, total:list.length };
      }
      showPass(f, res);
    } catch(x){ console.error(x); out.textContent = "Couldn't add you just now. Check your connection and try again."; }
    btn.disabled = false; btn.textContent = "Put me on the list →";
  });

  function showPass(f, r){
    form.hidden = true; const p = $("pass"); p.hidden = false;
    $("pNo").textContent = String(r.guest_no).padStart(3, "0");
    $("pName").textContent = f.name.trim();
    $("pRole").textContent = ROLES[f.role].label + (f.category ? " · " + f.category : "") + (f.city ? " · " + f.city.trim() : "");
    $("pCode").textContent = r.ref_code.toUpperCase();
    document.querySelector(".t-head .stub").innerHTML = `NO.<br>${String(r.guest_no).padStart(3, "0")}`;
    document.querySelector(".t-head h2").textContent = "You're on the list";
    const link = `${location.origin}${location.pathname}?ref=${r.ref_code}`;
    $("link").value = link;
    const msg = `I'm on the GigEka guest list! Sri Lanka's live scene, all in one place. Join with my link: ${link}`;
    $("wa").href = "https://wa.me/?text=" + encodeURIComponent(msg);
    if(navigator.share){ $("shareBtn").hidden = false; $("shareBtn").onclick = () => navigator.share({ title:"GigEka guest list", text:msg, url:link }).catch(() => {}); }
    $("admit").hidden = true;
    const passData = { no:String(r.guest_no).padStart(3, "0"), name:f.name.trim(), role:$("pRole").textContent,
      roleShort: ROLES[f.role].label + (f.category ? " · " + f.category : ""), code:r.ref_code, site:link.split("?")[0] };
    $("savePass").onclick = () => studio(passData);
    GLPass.confetti();
    $("invited").textContent = r.invited ? `${r.invited} friend${r.invited === 1 ? " has" : "s have"} joined with your link.` : "Nobody has used your link yet. Be the first to share it!";
    p.focus(); p.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block:"center" });
    count();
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
