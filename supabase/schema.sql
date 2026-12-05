-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.

create table if not exists public.bookings (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  name           text not null check (char_length(name) between 2 and 80),
  phone          text not null check (char_length(phone) between 9 and 30),
  service        text not null,
  preferred_date date,
  preferred_time text,
  message        text check (message is null or char_length(message) <= 600),
  channel        text not null default 'whatsapp' check (channel in ('whatsapp', 'email')),
  status         text not null default 'new' check (status in ('new', 'contacted', 'done', 'cancelled')),
  notes          text   -- your own internal notes
);

create index if not exists bookings_created_at_idx on public.bookings (created_at desc);
create index if not exists bookings_status_idx on public.bookings (status);

-- Lock the table down. With RLS on and NO policies, the public (anon) key can
-- read and write nothing. Only the server-side service-role key used by
-- /api/book can insert. You view bookings in Dashboard > Table Editor.
alter table public.bookings enable row level security;
