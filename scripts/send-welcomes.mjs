/* Send welcome emails to guests who never got one (run after Resend is verified, or after an outage).
   Needs the production env vars locally:
     vercel env pull .env.production.local --environment production
     npm run welcomes            (dry run: lists who would get one)
     npm run welcomes -- --send  (sends them)
   Then delete .env.production.local: it holds the database and email keys. */
import { catchUpWelcomes } from "../api/_lib/guest.js";

const send = process.argv.includes("--send");
const r = await catchUpWelcomes({ send, log: console.log });
console.log(`${r.pending} waiting · ${r.sent} sent · ${r.failed} failed${send ? "" : " (dry run: add --send to send)"}`);
process.exit(r.failed ? 1 : 0);
