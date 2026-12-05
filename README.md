# GigEka guest list

A one-page "get on the guest list" site for GigEka's early access. Static files, no build step.

## What it collects
Name, email, role (artist, crew, venue, organizer or fan), city, and optional category, WhatsApp and Instagram, plus consent. Each person gets a guest number and an invite link (`?ref=CODE`). The list counts how many friends joined with their link.

## Switch it on (Supabase)
1. In your Supabase project, open SQL Editor and run `supabase/guest_list.sql`.
2. Put the Project URL and publishable key in `config.js`.
3. Deploy on Vercel (import this repo, no settings needed).

Until step 2, the page runs in preview mode and saves sign-ups only in the visitor's browser.

## See and export the list
Supabase → Table Editor → `guest_list` → Export to CSV. The website can't read the list: there are no read policies, and joining goes through the `join_guest_list` function only.

## Privacy
The consent tick is required. Launch news is a separate, optional tick (`consent_updates`). Only message people about launch news if they ticked it. Delete a row if someone asks to be removed.
