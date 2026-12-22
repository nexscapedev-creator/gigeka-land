/* Guest list API tests: real SQL (PGlite), real handlers, captured email. Run: npm test */
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { startBackend, call, sent } from "./fake-backend.mjs";

let db, join, count, pass, ticket;
before(async () => {
  db = await startBackend();
  ({ default: join } = await import("../api/join.js"));
  ({ default: count } = await import("../api/count.js"));
  ({ default: pass } = await import("../api/pass.js"));
  ({ default: ticket } = await import("../api/ticket.js"));
});

const person = (o = {}) => ({ name: "Nimal Perera", email: "nimal@example.com", role: "artist", category: "DJ", city: "Colombo",
  consent: true, updates: false, turnstile: "ok-token", ...o });

test("joins the list, returns the pass and sends one welcome email", async () => {
  const r = await call(join, { method: "POST", url: "/api/join", body: person() });
  assert.equal(r.status, 200);
  assert.equal(r.body.is_new, true);
  assert.equal(r.body.guest_no, 1);
  assert.match(r.body.ref_code, /^[a-f0-9]{8}$/);
  assert.equal(r.body.email_sent, true);
  assert.equal(r.body.email, undefined, "never send the email address back");
  assert.equal(sent.length, 1);
  const m = sent[0];
  assert.deepEqual(m.to, ["nimal@example.com"]);
  assert.equal(m.headers["Idempotency-Key"], `welcome-${r.body.ref_code}`);
  assert.match(m.subject, /Guest No\. 001/);
  assert.doesNotMatch(m.html, /\{\{\w+\}\}/, "every placeholder is filled");
  assert.match(m.html, new RegExp(`/api/ticket\\?code=${r.body.ref_code}`));
  assert.match(m.html, new RegExp(`/guest-list/\\?pass=${r.body.ref_code}`));
  assert.match(m.text, /Your invite link: https:\/\/gigeka\.lk\/\?ref=/);
  const row = (await db.query("select welcomed_at, email from guest_list")).rows[0];
  assert.ok(row.welcomed_at, "welcomed_at is stamped");
});

test("joining again with the same email (any case) returns the same pass and no second email", async () => {
  const r = await call(join, { method: "POST", url: "/api/join", body: person({ email: "  NIMAL@Example.com " }) });
  assert.equal(r.status, 200);
  assert.equal(r.body.is_new, false);
  assert.equal(r.body.guest_no, 1);
  assert.equal(sent.length, 1);
});

test("an invite link credits the friend; a made-up code is dropped", async () => {
  const first = (await db.query("select ref_code from guest_list where id = 1")).rows[0].ref_code;
  const a = await call(join, { method: "POST", url: "/api/join", body: person({ name: "Kavi", email: "kavi@example.com", role: "organizer", category: "Weddings", ref: first }) });
  assert.equal(a.status, 200); assert.equal(a.body.guest_no, 2);
  const b = await call(join, { method: "POST", url: "/api/join", body: person({ name: "Ravi", email: "ravi@example.com", role: "venue", ref: "deadbeef" }) });
  assert.equal(b.status, 200);
  const rows = (await db.query("select email, referred_by from guest_list order by id")).rows;
  assert.equal(rows[1].referred_by, first);
  assert.equal(rows[2].referred_by, "", "unknown referral codes are not stored");
  const p = await call(pass, { url: `/api/pass?code=${first}` });
  assert.equal(p.body.invited, 1);
});

test("rejects bad input with a field to highlight", async () => {
  for (const [body, field] of [[person({ name: "  " }), "name"], [person({ email: "nope" }), "email"], [person({ role: "fan" }), "role"], [person({ consent: false }), "consent"]]) {
    const r = await call(join, { method: "POST", url: "/api/join", body });
    assert.equal(r.status, 400, field); assert.equal(r.body.field, field);
  }
  const r = await call(join, { method: "POST", url: "/api/join", body: "{not json" });
  assert.equal(r.status, 400);
  const g = await call(join, { method: "GET", url: "/api/join" });
  assert.equal(g.status, 405);
});

test("blocks a failed bot check and quietly drops honeypot hits", async () => {
  const before = (await db.query("select count(*)::int n from guest_list")).rows[0].n;
  const r = await call(join, { method: "POST", url: "/api/join", body: person({ email: "bot@example.com", turnstile: "bad" }) });
  assert.equal(r.status, 403);
  const h = await call(join, { method: "POST", url: "/api/join", body: person({ email: "bot2@example.com", website: "http://spam" }) });
  assert.equal(h.status, 200);
  assert.equal((await db.query("select count(*)::int n from guest_list")).rows[0].n, before);
});

test("trims and caps long fields instead of failing", async () => {
  const r = await call(join, { method: "POST", url: "/api/join", body: person({ name: "A".repeat(300), email: "long@example.com", instagram: "@handle", city: "C".repeat(90) }) });
  assert.equal(r.status, 200);
  const row = (await db.query("select name, instagram, city from guest_list where email = 'long@example.com'")).rows[0];
  assert.equal(row.name.length, 80); assert.equal(row.instagram, "handle"); assert.equal(row.city.length, 40);
});

test("escapes names in the email", async () => {
  sent.length = 0;
  await call(join, { method: "POST", url: "/api/join", body: person({ name: `<img src=x onerror=alert(1)> "Q"`, email: "xss@example.com" }) });
  assert.equal(sent.length, 1);
  assert.doesNotMatch(sent[0].html, /<img src=x/);
  assert.match(sent[0].html, /&lt;img src=x/);
});

test("count and pass endpoints", async () => {
  const c = await call(count, { url: "/api/count" });
  assert.equal(c.status, 200); assert.ok(c.body.total >= 4); assert.match(c.headers["cache-control"], /s-maxage=60/);
  assert.equal((await call(pass, { url: "/api/pass?code=zz" })).status, 400);
  assert.equal((await call(pass, { url: "/api/pass?code=00000000" })).status, 404);
  const code = (await db.query("select ref_code from guest_list where id = 2")).rows[0].ref_code;
  const p = await call(pass, { url: `/api/pass?code=${code.toUpperCase()}` });
  assert.equal(p.status, 200); assert.equal(p.body.name, "Kavi"); assert.equal(p.body.guest_no, 2); assert.equal(p.body.email, undefined);
});

test("ticket endpoint returns a PNG for a real code only", async () => {
  const code = (await db.query("select ref_code from guest_list where id = 1")).rows[0].ref_code;
  const t = await call(ticket, { url: `/api/ticket?code=${code}` });
  assert.equal(t.status, 200); assert.equal(t.headers["content-type"], "image/png");
  assert.deepEqual([...t.body.subarray(1, 4)].map(c => String.fromCharCode(c)).join(""), "PNG");
  assert.equal((await call(ticket, { url: "/api/ticket?code=00000000" })).status, 404);
});

test("the browser roles cannot touch the list or call the functions", async () => {
  for (const role of ["anon", "authenticated"]) {
    await assert.rejects(db.transaction(async tx => { await tx.exec(`set local role ${role}`); await tx.query("select * from public.guest_list"); }), /permission denied/);
    await assert.rejects(db.transaction(async tx => { await tx.exec(`set local role ${role}`); await tx.query("select * from public.guest_list_count()"); }), /permission denied/);
    await assert.rejects(db.transaction(async tx => { await tx.exec(`set local role ${role}`); await tx.query("select * from public.join_guest_list('a','a@b.co','artist')"); }), /permission denied/);
  }
});

test("catch-up sends the welcome emails that failed the first time, once", async () => {
  const { catchUpWelcomes } = await import("../api/_lib/guest.js");
  const r = await call(join, { method: "POST", url: "/api/join", body: person({ name: "Late Mail", email: "bounce-late@example.com" }) });
  assert.equal(r.body.email_sent, false, "the first send fails");
  const before = sent.length;

  const dry = await catchUpWelcomes({ pause: 0 });
  assert.ok(dry.pending >= 1);
  assert.equal(sent.length, before, "a dry run sends nothing");

  await db.query("update guest_list set email = 'late@example.com' where ref_code = $1", [r.body.ref_code]);   // the mail server works again
  const out = await catchUpWelcomes({ send: true, pause: 0 });
  assert.equal(out.failed, 0);
  const mine = sent.slice(before).filter(m => m.to[0] === "late@example.com");
  assert.equal(mine.length, 1);
  assert.match(mine[0].subject, new RegExp(`Guest No\\. ${String(r.body.guest_no).padStart(3, "0")}`));
  assert.equal(mine[0].headers["Idempotency-Key"], `welcome-${r.body.ref_code}`);
  assert.ok((await db.query("select welcomed_at from guest_list where ref_code = $1", [r.body.ref_code])).rows[0].welcomed_at);

  const again = await catchUpWelcomes({ send: true, pause: 0 });
  assert.equal(again.pending, 0, "nobody is left waiting");
});
