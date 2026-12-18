-- Clinic wait time: database for one clinic (one Supabase project per clinic).
-- Run once in the Supabase SQL editor. Safe to run again.

create table if not exists public.doctors (
  id                  text primary key,
  name                text not null,
  room                text not null,
  session_start       timestamptz not null,
  avg_consult_minutes integer not null default 15 check (avg_consult_minutes > 0)
);

create table if not exists public.bookings (
  ref            text primary key check (ref ~ '^[A-HJKMNP-Z2-9]{6}$'),
  doctor_id      text not null references public.doctors(id),
  first_name     text not null,
  queue_date     date not null,
  booked_at      timestamptz not null default now(),
  status         text not null default 'waiting'
                 check (status in ('waiting', 'in_consultation', 'completed', 'cancelled')),
  checked_in_at  timestamptz,
  checked_out_at timestamptz
);

create index if not exists bookings_queue_idx on public.bookings (doctor_id, queue_date, booked_at);

-- Only the server (service role key) reads or writes these tables.
-- Row level security with no policies blocks the public anon key entirely.
alter table public.doctors  enable row level security;
alter table public.bookings enable row level security;
revoke all on public.doctors, public.bookings from anon, authenticated;
grant select, insert, update, delete on public.doctors, public.bookings to service_role;

-- Live updates: whenever a booking changes, tell that doctor's waiting patients.
-- The message carries no booking data; each phone re-fetches its own wait.
create or replace function public.notify_queue_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send(
    jsonb_build_object('at', now()),
    'queue_changed',
    'queue-' || coalesce(new.doctor_id, old.doctor_id),
    false
  );
  return null;
end;
$$;

drop trigger if exists bookings_queue_changed on public.bookings;
create trigger bookings_queue_changed
after insert or update or delete on public.bookings
for each row execute function public.notify_queue_changed();
