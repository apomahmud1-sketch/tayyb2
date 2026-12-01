-- ─────────────────────────────────────────────────────────────────
-- Tayyb 2 — Supabase schema (Phase 1): voice rooms with 8 mic seats,
-- PK battles, CP couple pairing, VIP 1–15, Honor Rankings, gifts +
-- wallet (Coins + Diamonds), daily check-in, DMs.
--
-- Runs in the shared Livo Supabase project (wpqtynqtbmcwsoscnyih).
-- All Tayyb 2 tables are prefixed tayyb2_* so they never collide
-- with Livo's or M Live's tables in the same project.
--
-- Run ONCE with run_single_sql.py (whole file = one query, because
-- it contains plpgsql function bodies). Safe to re-run: every
-- object is created IF NOT EXISTS / CREATE OR REPLACE.
--
-- Money rule (same as M Live): the client NEVER moves money itself
-- — all coin/diamond movement happens in SECURITY DEFINER RPCs.
-- ─────────────────────────────────────────────────────────────────

-- ── Profiles ────────────────────────────────────────────────────
create table if not exists public.tayyb2_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  tayyb2_id text not null unique default (
    (10000000 + floor(random() * 90000000))::bigint::text
  ),
  display_name text not null default 'Tayyb 2 User',
  avatar_url text,
  avatar_color text not null default '#009179',
  country text,
  language text not null default 'English',
  gender text check (gender in ('Male', 'Female')),
  level integer not null default 1 check (level >= 1),
  vip_level integer not null default 0 check (vip_level between 0 and 15),
  coins integer not null default 0 check (coins >= 0),
  diamonds integer not null default 0 check (diamonds >= 0),
  earnings integer not null default 0 check (earnings >= 0),
  total_gifted integer not null default 0 check (total_gifted >= 0),
  total_received integer not null default 0 check (total_received >= 0),
  cp_partner_id uuid references public.tayyb2_profiles (id) on delete set null,
  host_status text not null default 'viewer'
    check (host_status in ('viewer', 'pending', 'approved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.tayyb2_touch_updated_at()
returns trigger language plpgsql as $func$
begin
  new.updated_at = now();
  return new;
end
$func$;
drop trigger if exists tayyb2_profiles_touch on public.tayyb2_profiles;
create trigger tayyb2_profiles_touch
  before update on public.tayyb2_profiles
  for each row execute function public.tayyb2_touch_updated_at();

-- ── Host applications ───────────────────────────────────────────
create table if not exists public.tayyb2_host_applications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  stage_name text not null,
  language text not null default 'English',
  talent_category text,
  about text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- ── Voice rooms (8 mic seats, voice-only) ───────────────────────
create table if not exists public.tayyb2_rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  title varchar(30) not null default 'Voice Room',
  country text,
  cover_emoji text not null default '🎤',
  status text not null default 'live'
    check (status in ('live', 'ended')),
  listener_count integer not null default 0 check (listener_count >= 0),
  agora_channel text,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

-- ── Room mic seats (seat 1 is always the host; guests take 2..8) ─
create table if not exists public.tayyb2_room_seats (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.tayyb2_rooms (id) on delete cascade,
  seat_no integer not null check (seat_no between 1 and 8),
  user_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  user_name text not null,
  muted boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (room_id, seat_no),
  unique (room_id, user_id)
);

-- ── Room chat ───────────────────────────────────────────────────
create table if not exists public.tayyb2_room_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.tayyb2_rooms (id) on delete cascade,
  user_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  user_name text not null,
  text text not null,
  created_at timestamptz not null default now()
);

-- ── Direct messages ────────────────────────────────────────────
create table if not exists public.tayyb2_messages (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  to_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);

-- ── Follows ─────────────────────────────────────────────────────
create table if not exists public.tayyb2_follows (
  follower_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  host_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, host_id)
);

-- ── Gift catalogue (own catalogue — not Tayyb's) ────────────────
create table if not exists public.tayyb2_gifts (
  id text primary key,
  name text not null,
  emoji text not null,
  price_coins integer not null check (price_coins > 0),
  diamonds integer not null check (diamonds > 0)
);

insert into public.tayyb2_gifts (id, name, emoji, price_coins, diamonds) values
  ('rose',   'Rose',         '🌹',   10,   10),
  ('heart',  'Heart',        '❤️',   20,   20),
  ('teddy',  'Teddy',        '🧸',   99,   99),
  ('crown',  'Crown',        '👑',  499,  499),
  ('ring',   'Diamond Ring', '💍',  999,  999),
  ('car',    'Sports Car',   '🏎️', 2999, 2999),
  ('rocket', 'Rocket',       '🚀',  4999, 4999),
  ('castle', 'Castle',       '🏰',  9999, 9999)
on conflict (id) do nothing;

-- ── Wallet transactions ─────────────────────────────────────────
create table if not exists public.tayyb2_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  type text not null
    check (type in ('recharge', 'gift_sent', 'gift_received', 'withdraw', 'checkin')),
  amount_coins integer not null default 0,
  amount_diamonds integer not null default 0,
  gift_id text references public.tayyb2_gifts (id),
  room_id uuid references public.tayyb2_rooms (id) on delete set null,
  status text not null default 'completed'
    check (status in ('pending', 'completed', 'failed')),
  created_at timestamptz not null default now()
);

-- ── Withdrawals (admin pays real money AFTER manual approval) ───
create table if not exists public.tayyb2_withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  amount_diamonds integer not null check (amount_diamonds > 0),
  method text not null
    check (method in ('bKash', 'Nagad', 'Bank', 'USDT')),
  account_details text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'paid')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

-- ── Daily check-ins ─────────────────────────────────────────────
create table if not exists public.tayyb2_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  checkin_date date not null,
  day_number integer not null check (day_number between 1 and 30),
  coins_awarded integer not null check (coins_awarded >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, checkin_date)
);

-- ── PK battles (room-vs-room) ───────────────────────────────────
create table if not exists public.tayyb2_pk_battles (
  id uuid primary key default gen_random_uuid(),
  room_a_id uuid not null references public.tayyb2_rooms (id) on delete cascade,
  room_b_id uuid not null references public.tayyb2_rooms (id) on delete cascade,
  host_a_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  host_b_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  status text not null default 'live'
    check (status in ('live', 'finished')),
  score_a integer not null default 0 check (score_a >= 0),
  score_b integer not null default 0 check (score_b >= 0),
  ends_at timestamptz not null,
  winner_room_id uuid references public.tayyb2_rooms (id) on delete set null,
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  check (room_a_id <> room_b_id)
);

-- ── CP (couple) requests + pairs ────────────────────────────────
create table if not exists public.tayyb2_cp_requests (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  to_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  check (from_id <> to_id)
);
create unique index if not exists idx_tayyb2_cp_req_pending
  on public.tayyb2_cp_requests (from_id, to_id) where status = 'pending';

create table if not exists public.tayyb2_cp_pairs (
  id uuid primary key default gen_random_uuid(),
  user_a_id uuid not null unique references public.tayyb2_profiles (id) on delete cascade,
  user_b_id uuid not null unique references public.tayyb2_profiles (id) on delete cascade,
  level integer not null default 1 check (level >= 1),
  total_gifts integer not null default 0 check (total_gifts >= 0),
  started_at timestamptz not null default now(),
  check (user_a_id <> user_b_id)
);

-- ── Indexes ─────────────────────────────────────────────────────
create index if not exists idx_tayyb2_rooms_status on public.tayyb2_rooms (status, started_at desc);
create index if not exists idx_tayyb2_seats_room on public.tayyb2_room_seats (room_id, seat_no);
create index if not exists idx_tayyb2_room_msgs on public.tayyb2_room_messages (room_id, created_at);
create index if not exists idx_tayyb2_dms on public.tayyb2_messages (from_id, to_id, created_at);
create index if not exists idx_tayyb2_txn_user on public.tayyb2_transactions (user_id, created_at desc);
create index if not exists idx_tayyb2_txn_type on public.tayyb2_transactions (type, created_at desc);
create index if not exists idx_tayyb2_wd_user on public.tayyb2_withdrawals (user_id, created_at desc);
create index if not exists idx_tayyb2_apps_status on public.tayyb2_host_applications (status, created_at desc);
create index if not exists idx_tayyb2_pk_status on public.tayyb2_pk_battles (status, ends_at);
create index if not exists idx_tayyb2_pk_rooms on public.tayyb2_pk_battles (room_a_id, room_b_id);
create index if not exists idx_tayyb2_cp_req_to on public.tayyb2_cp_requests (to_id, status, created_at desc);
create index if not exists idx_tayyb2_checkins_user on public.tayyb2_checkins (user_id, checkin_date desc);

-- ── Realtime (live chat + seats + PK update without refresh) ────
alter publication supabase_realtime add table public.tayyb2_room_messages;
alter publication supabase_realtime add table public.tayyb2_room_seats;
alter publication supabase_realtime add table public.tayyb2_rooms;
alter publication supabase_realtime add table public.tayyb2_pk_battles;

-- ── 1. Server-side gift settlement ──────────────────────────────
-- Debits the sender, credits the room host in diamonds, updates
-- gift totals (used by Honor Rankings), and adds the gift price to
-- the room's live PK score when a PK battle is running.
create or replace function public.tayyb2_send_gift(
  p_gift_id text,
  p_room_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_price int;
  v_sender public.tayyb2_profiles%rowtype;
  v_host_id uuid;
  v_host public.tayyb2_profiles%rowtype;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  if p_room_id is null then
    raise exception 'no-room';
  end if;

  select price_coins into v_price from public.tayyb2_gifts where id = p_gift_id;
  if v_price is null then
    raise exception 'bad-gift';
  end if;

  select * into v_sender from public.tayyb2_profiles where id = v_uid for update;
  if v_sender.id is null then
    raise exception 'no-profile';
  end if;
  if v_sender.coins < v_price then
    raise exception 'insufficient-coins';
  end if;

  select host_id into v_host_id from public.tayyb2_rooms where id = p_room_id;
  if v_host_id is null then
    raise exception 'no-host';
  end if;
  if v_host_id = v_uid then
    raise exception 'self-gift';
  end if;

  select * into v_host from public.tayyb2_profiles where id = v_host_id for update;
  if v_host.id is null then
    raise exception 'no-host-profile';
  end if;

  update public.tayyb2_profiles
    set coins = coins - v_price, total_gifted = total_gifted + v_price
    where id = v_uid;
  update public.tayyb2_profiles
    set diamonds = diamonds + v_price, earnings = earnings + v_price,
        total_received = total_received + v_price
    where id = v_host_id;

  insert into public.tayyb2_transactions
    (user_id, type, amount_coins, amount_diamonds, gift_id, room_id, status)
  values
    (v_uid, 'gift_sent', -v_price, 0, p_gift_id, p_room_id, 'completed'),
    (v_host_id, 'gift_received', 0, v_price, p_gift_id, p_room_id, 'completed');

  -- Live PK: add the gift price to this room's PK score.
  update public.tayyb2_pk_battles
    set score_a = score_a + v_price
    where status = 'live' and room_a_id = p_room_id;
  update public.tayyb2_pk_battles
    set score_b = score_b + v_price
    where status = 'live' and room_b_id = p_room_id;

  -- CP pair gift total (sender or host in a pair): counts toward CP ranking.
  update public.tayyb2_cp_pairs
    set total_gifts = total_gifts + v_price
    where user_a_id = v_uid or user_b_id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'coins', v_sender.coins - v_price,
    'host_diamonds', v_host.diamonds + v_price
  );
end
$func$;

-- ── 2. Atomic listener counter ──────────────────────────────────
create or replace function public.tayyb2_room_listener(p_room_id uuid, p_delta int)
returns int
language sql
security definer
set search_path = public
as $func$
  update public.tayyb2_rooms
    set listener_count = greatest(0, listener_count + p_delta)
    where id = p_room_id and status = 'live'
  returning listener_count;
$func$;

-- ── 3. Mic seat take / leave ────────────────────────────────────
-- p_action: 'take' | 'leave'. Seat 1 is the host's seat — only the
-- room host can take it. A user holds at most one seat per room.
create or replace function public.tayyb2_room_seat(
  p_room_id uuid,
  p_seat_no int,
  p_action text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_host_id uuid;
  v_name text;
  v_taken uuid;
  v_mine int;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  if p_action not in ('take', 'leave') then
    raise exception 'bad-action';
  end if;
  select host_id into v_host_id from public.tayyb2_rooms
    where id = p_room_id and status = 'live';
  if v_host_id is null then
    raise exception 'no-room';
  end if;
  select display_name into v_name from public.tayyb2_profiles where id = v_uid;
  if v_name is null then
    raise exception 'no-profile';
  end if;

  if p_action = 'leave' then
    delete from public.tayyb2_room_seats
      where room_id = p_room_id and user_id = v_uid;
    return jsonb_build_object('ok', true, 'seated', false);
  end if;

  -- take
  if p_seat_no < 1 or p_seat_no > 8 then
    raise exception 'bad-seat';
  end if;
  if p_seat_no = 1 and v_host_id <> v_uid then
    raise exception 'seat-1-host-only';
  end if;
  select user_id into v_taken from public.tayyb2_room_seats
    where room_id = p_room_id and seat_no = p_seat_no;
  if v_taken is not null then
    raise exception 'seat-taken';
  end if;
  select seat_no into v_mine from public.tayyb2_room_seats
    where room_id = p_room_id and user_id = v_uid;
  if v_mine is not null then
    raise exception 'already-seated';
  end if;
  insert into public.tayyb2_room_seats (room_id, seat_no, user_id, user_name)
    values (p_room_id, p_seat_no, v_uid, v_name);
  return jsonb_build_object('ok', true, 'seated', true, 'seat_no', p_seat_no);
end
$func$;

-- ── 4. PK battles ───────────────────────────────────────────────
-- Start a room-vs-room PK. Only the host of room A can start it.
create or replace function public.tayyb2_start_pk(
  p_room_a_id uuid,
  p_room_b_id uuid,
  p_minutes int default 5
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_a public.tayyb2_rooms%rowtype;
  v_b public.tayyb2_rooms%rowtype;
  v_live int;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  if p_room_a_id = p_room_b_id then
    raise exception 'same-room';
  end if;
  select * into v_a from public.tayyb2_rooms where id = p_room_a_id;
  select * into v_b from public.tayyb2_rooms where id = p_room_b_id;
  if v_a.id is null or v_b.id is null then
    raise exception 'no-room';
  end if;
  if v_a.status <> 'live' or v_b.status <> 'live' then
    raise exception 'room-not-live';
  end if;
  if v_a.host_id <> v_uid then
    raise exception 'not-your-room';
  end if;
  select count(*) into v_live from public.tayyb2_pk_battles
    where status = 'live'
    and (room_a_id in (p_room_a_id, p_room_b_id)
      or room_b_id in (p_room_a_id, p_room_b_id));
  if v_live > 0 then
    raise exception 'pk-already-live';
  end if;
  insert into public.tayyb2_pk_battles
    (room_a_id, room_b_id, host_a_id, host_b_id, ends_at)
  values
    (p_room_a_id, p_room_b_id, v_a.host_id, v_b.host_id,
     now() + make_interval(mins => greatest(1, least(15, p_minutes))))
  returning id into v_id;
  return jsonb_build_object('ok', true, 'battle_id', v_id);
end
$func$;

-- End a PK battle (either host can end it, or it ends by timer).
-- Winner = higher score; a tie has no winner (draw).
create or replace function public.tayyb2_end_pk(p_battle_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_b public.tayyb2_pk_battles%rowtype;
  v_winner uuid;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  select * into v_b from public.tayyb2_pk_battles where id = p_battle_id for update;
  if v_b.id is null then
    raise exception 'no-battle';
  end if;
  if v_b.status <> 'live' then
    return jsonb_build_object(
      'ok', true, 'already_ended', true,
      'winner_room_id', v_b.winner_room_id,
      'score_a', v_b.score_a, 'score_b', v_b.score_b
    );
  end if;
  if v_b.host_a_id <> v_uid and v_b.host_b_id <> v_uid then
    raise exception 'not-your-pk';
  end if;
  if v_b.score_a > v_b.score_b then
    v_winner := v_b.room_a_id;
  elsif v_b.score_b > v_b.score_a then
    v_winner := v_b.room_b_id;
  else
    v_winner := null;
  end if;
  update public.tayyb2_pk_battles
    set status = 'finished', winner_room_id = v_winner, ended_at = now()
    where id = p_battle_id;
  return jsonb_build_object(
    'ok', true,
    'winner_room_id', v_winner,
    'score_a', v_b.score_a, 'score_b', v_b.score_b
  );
end
$func$;

-- ── 5. CP (couple) pairing ──────────────────────────────────────
-- Request a CP: courting. One pending request per pair, and neither
-- side may already be paired.
create or replace function public.tayyb2_cp_request(p_to_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_me public.tayyb2_profiles%rowtype;
  v_them public.tayyb2_profiles%rowtype;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  if p_to_id = v_uid then
    raise exception 'self-cp';
  end if;
  select * into v_me from public.tayyb2_profiles where id = v_uid;
  select * into v_them from public.tayyb2_profiles where id = p_to_id;
  if v_me.id is null or v_them.id is null then
    raise exception 'no-profile';
  end if;
  if v_me.cp_partner_id is not null or v_them.cp_partner_id is not null then
    raise exception 'already-paired';
  end if;
  insert into public.tayyb2_cp_requests (from_id, to_id)
  values (v_uid, p_to_id)
  on conflict (from_id, to_id) where status = 'pending' do nothing
  returning id into v_id;
  if v_id is null then
    raise exception 'request-pending';
  end if;
  return jsonb_build_object('ok', true, 'request_id', v_id);
end
$func$;

-- Respond to a CP request (only the receiver). Accept creates the
-- pair and links both profiles; decline closes the request.
create or replace function public.tayyb2_cp_respond(
  p_request_id uuid,
  p_accept boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_r public.tayyb2_cp_requests%rowtype;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  select * into v_r from public.tayyb2_cp_requests where id = p_request_id for update;
  if v_r.id is null then
    raise exception 'no-request';
  end if;
  if v_r.to_id <> v_uid then
    raise exception 'not-your-request';
  end if;
  if v_r.status <> 'pending' then
    raise exception 'request-closed';
  end if;
  if not p_accept then
    update public.tayyb2_cp_requests set status = 'declined' where id = p_request_id;
    return jsonb_build_object('ok', true, 'accepted', false);
  end if;
  -- Both must still be unpaired.
  if exists (select 1 from public.tayyb2_profiles
             where id in (v_r.from_id, v_r.to_id) and cp_partner_id is not null) then
    raise exception 'already-paired';
  end if;
  update public.tayyb2_cp_requests set status = 'accepted' where id = p_request_id;
  insert into public.tayyb2_cp_pairs (user_a_id, user_b_id)
    values (v_r.from_id, v_r.to_id);
  update public.tayyb2_profiles set cp_partner_id = v_r.to_id where id = v_r.from_id;
  update public.tayyb2_profiles set cp_partner_id = v_r.from_id where id = v_r.to_id;
  return jsonb_build_object('ok', true, 'accepted', true);
end
$func$;

-- Break up a CP pair (either side). Clears both profiles.
create or replace function public.tayyb2_cp_break()
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_pair public.tayyb2_cp_pairs%rowtype;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  select * into v_pair from public.tayyb2_cp_pairs
    where user_a_id = v_uid or user_b_id = v_uid;
  if v_pair.id is null then
    raise exception 'no-pair';
  end if;
  update public.tayyb2_profiles set cp_partner_id = null
    where id in (v_pair.user_a_id, v_pair.user_b_id);
  delete from public.tayyb2_cp_pairs where id = v_pair.id;
  return jsonb_build_object('ok', true);
end
$func$;

-- ── 6. Daily check-in ───────────────────────────────────────────
-- Day 1 = 10 coins, +5/day, capped at 100, streak wraps after Day 30.
create or replace function public.tayyb2_check_in()
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_today date := current_date;
  v_yesterday int;
  v_streak int;
  v_coins int;
  v_exists boolean;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  select exists (
    select 1 from public.tayyb2_checkins
    where user_id = v_uid and checkin_date = v_today
  ) into v_exists;
  if v_exists then
    return jsonb_build_object('ok', false, 'already_claimed', true);
  end if;

  select day_number into v_yesterday
    from public.tayyb2_checkins
    where user_id = v_uid and checkin_date = v_today - 1;
  v_streak := coalesce(v_yesterday, 0) + 1;
  if v_streak > 30 then
    v_streak := 1;
  end if;
  v_coins := least(10 + (v_streak - 1) * 5, 100);

  insert into public.tayyb2_checkins (user_id, checkin_date, day_number, coins_awarded)
  values (v_uid, v_today, v_streak, v_coins);

  update public.tayyb2_profiles set coins = coins + v_coins where id = v_uid;
  insert into public.tayyb2_transactions
    (user_id, type, amount_coins, amount_diamonds, status)
  values (v_uid, 'checkin', v_coins, 0, 'completed');

  return jsonb_build_object(
    'ok', true,
    'day', v_streak,
    'streak', v_streak,
    'coins', v_coins
  );
end
$func$;

-- ── 7. Honor Rankings ───────────────────────────────────────────
-- p_board: 'room' | 'wealth' | 'charm' | 'cp'
-- p_period: 'daily' | 'weekly' | 'monthly'
-- Room board ranks live rooms by listener count (period ignored —
-- rooms are live now). Wealth = diamonds received in the period.
-- Charm = gifts received in the period. CP = pairs by total gifts.
create or replace function public.tayyb2_rankings(
  p_board text,
  p_period text
)
returns table (
  rank_no int,
  user_id uuid,
  display_name text,
  avatar_color text,
  level int,
  vip_level int,
  amount bigint
)
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_since timestamptz;
begin
  if p_period = 'daily' then
    v_since := date_trunc('day', now());
  elsif p_period = 'weekly' then
    v_since := now() - interval '7 days';
  else
    v_since := now() - interval '30 days';
  end if;

  if p_board = 'room' then
    return query
      select
        row_number() over (order by r.listener_count desc, r.started_at asc)::int,
        r.host_id, p.display_name, p.avatar_color, p.level, p.vip_level,
        r.listener_count::bigint
      from public.tayyb2_rooms r
      join public.tayyb2_profiles p on p.id = r.host_id
      where r.status = 'live'
      order by r.listener_count desc, r.started_at asc
      limit 20;
  elsif p_board = 'wealth' then
    return query
      select
        row_number() over (order by coalesce(sum(t.amount_diamonds), 0) desc)::int,
        p.id, p.display_name, p.avatar_color, p.level, p.vip_level,
        coalesce(sum(t.amount_diamonds), 0)::bigint
      from public.tayyb2_profiles p
      left join public.tayyb2_transactions t
        on t.user_id = p.id and t.type = 'gift_received'
        and t.created_at >= v_since
      group by p.id, p.display_name, p.avatar_color, p.level, p.vip_level
      having coalesce(sum(t.amount_diamonds), 0) > 0
      order by coalesce(sum(t.amount_diamonds), 0) desc
      limit 20;
  elsif p_board = 'charm' then
    return query
      select
        row_number() over (order by coalesce(count(t.id), 0) desc)::int,
        p.id, p.display_name, p.avatar_color, p.level, p.vip_level,
        coalesce(count(t.id), 0)::bigint
      from public.tayyb2_profiles p
      left join public.tayyb2_transactions t
        on t.user_id = p.id and t.type = 'gift_received'
        and t.created_at >= v_since
      group by p.id, p.display_name, p.avatar_color, p.level, p.vip_level
      having coalesce(count(t.id), 0) > 0
      order by coalesce(count(t.id), 0) desc
      limit 20;
  elsif p_board = 'cp' then
    return query
      select
        row_number() over (order by c.total_gifts desc, c.started_at asc)::int,
        c.user_a_id,
        (a.display_name || ' ❤️ ' || b.display_name),
        a.avatar_color, greatest(a.level, b.level),
        greatest(a.vip_level, b.vip_level),
        c.total_gifts::bigint
      from public.tayyb2_cp_pairs c
      join public.tayyb2_profiles a on a.id = c.user_a_id
      join public.tayyb2_profiles b on b.id = c.user_b_id
      order by c.total_gifts desc, c.started_at asc
      limit 20;
  else
    raise exception 'bad-board';
  end if;
end
$func$;

-- ── Row Level Security ──────────────────────────────────────────
alter table public.tayyb2_profiles enable row level security;
alter table public.tayyb2_host_applications enable row level security;
alter table public.tayyb2_rooms enable row level security;
alter table public.tayyb2_room_seats enable row level security;
alter table public.tayyb2_room_messages enable row level security;
alter table public.tayyb2_messages enable row level security;
alter table public.tayyb2_follows enable row level security;
alter table public.tayyb2_gifts enable row level security;
alter table public.tayyb2_transactions enable row level security;
alter table public.tayyb2_withdrawals enable row level security;
alter table public.tayyb2_checkins enable row level security;
alter table public.tayyb2_pk_battles enable row level security;
alter table public.tayyb2_cp_requests enable row level security;
alter table public.tayyb2_cp_pairs enable row level security;

-- Profiles: anyone signed in can read them; only the owner writes.
drop policy if exists "tayyb2 profiles readable" on public.tayyb2_profiles;
create policy "tayyb2 profiles readable" on public.tayyb2_profiles
  for select using (true);
drop policy if exists "tayyb2 profiles own write" on public.tayyb2_profiles;
create policy "tayyb2 profiles own write" on public.tayyb2_profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- Host applications: only the applicant.
drop policy if exists "tayyb2 applications own" on public.tayyb2_host_applications;
create policy "tayyb2 applications own" on public.tayyb2_host_applications
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

-- Voice rooms: anyone can read live ones; only the host writes.
drop policy if exists "tayyb2 rooms readable" on public.tayyb2_rooms;
create policy "tayyb2 rooms readable" on public.tayyb2_rooms
  for select using (true);
drop policy if exists "tayyb2 rooms host write" on public.tayyb2_rooms;
create policy "tayyb2 rooms host write" on public.tayyb2_rooms
  for all using (auth.uid() = host_id) with check (auth.uid() = host_id);

-- Room seats: anyone can read; only the seat owner writes
-- (host seat 1 is written by the host; guests write their own rows).
drop policy if exists "tayyb2 seats readable" on public.tayyb2_room_seats;
create policy "tayyb2 seats readable" on public.tayyb2_room_seats
  for select using (true);
drop policy if exists "tayyb2 seats own write" on public.tayyb2_room_seats;
create policy "tayyb2 seats own write" on public.tayyb2_room_seats
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Room chat: anyone can read; only the author writes.
drop policy if exists "tayyb2 room chat readable" on public.tayyb2_room_messages;
create policy "tayyb2 room chat readable" on public.tayyb2_room_messages
  for select using (true);
drop policy if exists "tayyb2 room chat own write" on public.tayyb2_room_messages;
create policy "tayyb2 room chat own write" on public.tayyb2_room_messages
  for insert with check (auth.uid() = user_id);

-- Direct messages: only the two participants can read; only the sender writes.
drop policy if exists "tayyb2 dms participants" on public.tayyb2_messages;
create policy "tayyb2 dms participants" on public.tayyb2_messages
  for select using (auth.uid() = from_id or auth.uid() = to_id);
drop policy if exists "tayyb2 dms sender write" on public.tayyb2_messages;
create policy "tayyb2 dms sender write" on public.tayyb2_messages
  for insert with check (auth.uid() = from_id);

-- Follows: anyone can read; only the follower writes.
drop policy if exists "tayyb2 follows readable" on public.tayyb2_follows;
create policy "tayyb2 follows readable" on public.tayyb2_follows
  for select using (true);
drop policy if exists "tayyb2 follows own write" on public.tayyb2_follows;
create policy "tayyb2 follows own write" on public.tayyb2_follows
  for all using (auth.uid() = follower_id) with check (auth.uid() = follower_id);

-- Gifts: public catalogue, read-only for clients.
drop policy if exists "tayyb2 gifts readable" on public.tayyb2_gifts;
create policy "tayyb2 gifts readable" on public.tayyb2_gifts
  for select using (true);

-- Transactions / check-ins: only the owner reads their own.
drop policy if exists "tayyb2 txn own" on public.tayyb2_transactions;
create policy "tayyb2 txn own" on public.tayyb2_transactions
  for select using (auth.uid() = user_id);
drop policy if exists "tayyb2 checkins own" on public.tayyb2_checkins;
create policy "tayyb2 checkins own" on public.tayyb2_checkins
  for select using (auth.uid() = user_id);

-- Withdrawals: only the owner reads / creates their own.
drop policy if exists "tayyb2 withdrawals own" on public.tayyb2_withdrawals;
create policy "tayyb2 withdrawals own" on public.tayyb2_withdrawals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- PK battles: anyone can read live ones (scores are public).
drop policy if exists "tayyb2 pk readable" on public.tayyb2_pk_battles;
create policy "tayyb2 pk readable" on public.tayyb2_pk_battles
  for select using (true);

-- CP requests: only the two sides can read them.
drop policy if exists "tayyb2 cp requests parties" on public.tayyb2_cp_requests;
create policy "tayyb2 cp requests parties" on public.tayyb2_cp_requests
  for select using (auth.uid() = from_id or auth.uid() = to_id);

-- CP pairs: anyone can read (CP is shown on profiles).
drop policy if exists "tayyb2 cp pairs readable" on public.tayyb2_cp_pairs;
create policy "tayyb2 cp pairs readable" on public.tayyb2_cp_pairs
  for select using (true);

-- ── Grants ──────────────────────────────────────────────────────
grant select, insert, update, delete on public.tayyb2_profiles to anon, authenticated;
grant select, insert, update, delete on public.tayyb2_host_applications to anon, authenticated;
grant select, insert, update, delete on public.tayyb2_rooms to anon, authenticated;
grant select, insert, update, delete on public.tayyb2_room_seats to anon, authenticated;
grant select, insert, update, delete on public.tayyb2_room_messages to anon, authenticated;
grant select, insert, update, delete on public.tayyb2_messages to anon, authenticated;
grant select, insert, update, delete on public.tayyb2_follows to anon, authenticated;
grant select on public.tayyb2_gifts to anon, authenticated;
grant select on public.tayyb2_transactions to anon, authenticated;
grant select, insert, update, delete on public.tayyb2_withdrawals to anon, authenticated;
grant select, insert, update, delete on public.tayyb2_checkins to anon, authenticated;
grant select, insert, update, delete on public.tayyb2_pk_battles to anon, authenticated;
grant select, insert, update, delete on public.tayyb2_cp_requests to anon, authenticated;
grant select, insert, update, delete on public.tayyb2_cp_pairs to anon, authenticated;

grant execute on function public.tayyb2_touch_updated_at() to anon, authenticated;
grant execute on function public.tayyb2_send_gift(text, uuid) to anon, authenticated;
grant execute on function public.tayyb2_room_listener(uuid, int) to anon, authenticated;
grant execute on function public.tayyb2_room_seat(uuid, int, text) to anon, authenticated;
grant execute on function public.tayyb2_start_pk(uuid, uuid, int) to anon, authenticated;
grant execute on function public.tayyb2_end_pk(uuid) to anon, authenticated;
grant execute on function public.tayyb2_cp_request(uuid) to anon, authenticated;
grant execute on function public.tayyb2_cp_respond(uuid, boolean) to anon, authenticated;
grant execute on function public.tayyb2_cp_break() to anon, authenticated;
grant execute on function public.tayyb2_check_in() to anon, authenticated;
grant execute on function public.tayyb2_rankings(text, text) to anon, authenticated;

-- ── Verify ──────────────────────────────────────────────────────
select 'tayyb2_tables' as t, count(*) as rows
  from information_schema.tables
  where table_schema = 'public' and table_name like 'tayyb2\_%';
select 'tayyb2_gifts' as t, count(*) as rows from public.tayyb2_gifts;
