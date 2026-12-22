-- GigEka guest list. Run once on the Supabase project (SQL editor or migration).
-- The website never talks to the database directly: the /api functions call these
-- functions with the server-only secret key. Nobody can read the list from the browser;
-- you see it in Table Editor → guest_list (and can export it as CSV).

create table if not exists public.guest_list (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (char_length(email) between 5 and 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  whatsapp text not null default '' check (char_length(whatsapp) <= 20),
  role text not null check (role in ('artist','crew','venue','organizer')),
  category text not null default '' check (char_length(category) <= 40),
  city text not null default '' check (char_length(city) <= 40),
  instagram text not null default '' check (char_length(instagram) <= 40),
  ref_code text unique not null default substr(md5(random()::text || clock_timestamp()::text), 1, 8),
  referred_by text not null default '' check (char_length(referred_by) <= 8),
  consent_updates boolean not null default false,
  welcomed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists guest_list_email on public.guest_list (lower(email));
create index if not exists guest_list_referred_by on public.guest_list (referred_by) where referred_by <> '';
alter table public.guest_list enable row level security;
-- no policies on purpose: anon and authenticated users can't select, insert or change rows
revoke all on table public.guest_list from anon, authenticated;

-- join (or re-join) the list. is_new tells the server whether to send the welcome email.
drop function if exists public.join_guest_list(text,text,text,text,text,text,text,text,boolean);
create function public.join_guest_list(
  p_name text, p_email text, p_role text, p_city text default '', p_category text default '',
  p_whatsapp text default '', p_instagram text default '', p_ref text default '', p_updates boolean default false)
returns table(guest_no bigint, ref_code text, invited bigint, total bigint, is_new boolean,
              name text, role text, category text, city text)
language plpgsql security definer set search_path = public as $$
declare g guest_list; fresh boolean := false; r text := lower(coalesce(nullif(trim(p_ref), ''), ''));
begin
  select * into g from guest_list x where lower(x.email) = lower(trim(p_email));
  if not found then
    -- only keep a referral code that belongs to someone on the list
    if r <> '' and not exists (select 1 from guest_list x where x.ref_code = r) then r := ''; end if;
    insert into guest_list (name, email, role, city, category, whatsapp, instagram, referred_by, consent_updates)
    values (trim(p_name), lower(trim(p_email)), p_role, trim(p_city), trim(p_category), trim(p_whatsapp),
            regexp_replace(trim(p_instagram), '^@', ''), r, coalesce(p_updates, false))
    on conflict do nothing
    returning * into g;
    if g.id is null then  -- lost a race with the same email
      select * into g from guest_list x where lower(x.email) = lower(trim(p_email));
    else
      fresh := true;
    end if;
  end if;
  return query select
    (select count(*) from guest_list x where x.id <= g.id),
    g.ref_code,
    (select count(*) from guest_list x where x.referred_by = g.ref_code),
    (select count(*) from guest_list),
    fresh, g.name, g.role, g.category, g.city;
end $$;

-- a returning guest's pass, looked up by their invite code (no email or phone)
create or replace function public.guest_pass(p_code text)
returns table(guest_no bigint, ref_code text, invited bigint, total bigint, name text, role text, category text, city text)
language sql stable security definer set search_path = public as $$
  select (select count(*) from guest_list x where x.id <= g.id), g.ref_code,
         (select count(*) from guest_list x where x.referred_by = g.ref_code),
         (select count(*) from guest_list), g.name, g.role, g.category, g.city
  from guest_list g where g.ref_code = lower(trim(p_code));
$$;

-- public counter numbers, no personal data
create or replace function public.guest_list_count() returns table(total bigint, artists bigint, organizers bigint)
language sql stable security definer set search_path = public as $$
  select count(*), count(*) filter (where role in ('artist','crew','venue')), count(*) filter (where role = 'organizer') from guest_list;
$$;

-- only the server (secret / service_role key) may call these
revoke all on function public.join_guest_list(text,text,text,text,text,text,text,text,boolean) from public, anon, authenticated;
revoke all on function public.guest_pass(text) from public, anon, authenticated;
revoke all on function public.guest_list_count() from public, anon, authenticated;
grant execute on function public.join_guest_list(text,text,text,text,text,text,text,text,boolean) to service_role;
grant execute on function public.guest_pass(text) to service_role;
grant execute on function public.guest_list_count() to service_role;
