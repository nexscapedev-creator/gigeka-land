-- GigEka guest list. Run once in Supabase → SQL Editor.
-- Visitors can join through join_guest_list() only. Nobody can read the list from the website;
-- you see it in Table Editor → guest_list (and can export it as CSV).

create table if not exists public.guest_list (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (char_length(email) between 5 and 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  whatsapp text default '' check (char_length(whatsapp) <= 20),
  role text not null check (role in ('artist','crew','venue','organizer','fan')),
  category text default '' check (char_length(category) <= 40),
  city text default '' check (char_length(city) <= 40),
  instagram text default '' check (char_length(instagram) <= 40),
  ref_code text unique not null default substr(md5(random()::text || clock_timestamp()::text), 1, 8),
  referred_by text default '' check (char_length(referred_by) <= 8),
  consent_updates boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists guest_list_email on public.guest_list (lower(email));
alter table public.guest_list enable row level security;
-- no policies on purpose: the browser can't select, insert or change rows directly

-- join (or re-join) the list; returns the guest number, their invite code and how many they've invited
create or replace function public.join_guest_list(
  p_name text, p_email text, p_role text, p_city text default '', p_category text default '',
  p_whatsapp text default '', p_instagram text default '', p_ref text default '', p_updates boolean default false)
returns table(guest_no bigint, ref_code text, invited bigint, total bigint)
language plpgsql security definer set search_path = public as $$
declare g guest_list;
begin
  select * into g from guest_list where lower(email) = lower(trim(p_email));
  if not found then
    insert into guest_list (name, email, role, city, category, whatsapp, instagram, referred_by, consent_updates)
    values (trim(p_name), lower(trim(p_email)), p_role, trim(p_city), trim(p_category), trim(p_whatsapp),
            regexp_replace(trim(p_instagram), '^@', ''), coalesce(nullif(trim(p_ref), ''), ''), coalesce(p_updates, false))
    returning * into g;
  end if;
  return query select
    (select count(*) from guest_list x where x.id <= g.id),
    g.ref_code,
    (select count(*) from guest_list x where x.referred_by = g.ref_code),
    (select count(*) from guest_list);
end $$;
revoke all on function public.join_guest_list(text,text,text,text,text,text,text,text,boolean) from public;
grant execute on function public.join_guest_list(text,text,text,text,text,text,text,text,boolean) to anon, authenticated;

-- public counter for the page ("312 on the list"), no personal data
create or replace function public.guest_list_count() returns table(total bigint, artists bigint, organizers bigint)
language sql stable security definer set search_path = public as $$
  select count(*), count(*) filter (where role in ('artist','crew','venue')), count(*) filter (where role = 'organizer') from guest_list;
$$;
grant execute on function public.guest_list_count() to anon, authenticated;
