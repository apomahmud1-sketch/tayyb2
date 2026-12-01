-- ─────────────────────────────────────────────────────────────────
-- Tayyb 2 — Phase 2 schema + RPCs (applied with run_single_sql.py).
-- New: Dynamic Posts, Family system, Game Center (server-random
-- RPS/dice + capped Ludo bonus), Lucky Bag / Treasure Chest,
-- Notices, Room moderation (host mute/kick/guard), join notices,
-- Heartbeat XP, gift-animation feed (transactions visible in rooms).
-- All money moves server-side (SECURITY DEFINER). No demo data.
-- ─────────────────────────────────────────────────────────────────

-- ── Dynamic Posts ───────────────────────────────────────────────
create table if not exists public.tayyb2_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 500),
  topic text not null default 'Voice Room',
  cover_emoji text not null default '💬',
  created_at timestamptz not null default now()
);
create table if not exists public.tayyb2_post_likes (
  post_id uuid not null references public.tayyb2_posts (id) on delete cascade,
  user_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create table if not exists public.tayyb2_post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.tayyb2_posts (id) on delete cascade,
  user_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  user_name text not null,
  text text not null check (char_length(text) between 1 and 300),
  created_at timestamptz not null default now()
);

-- ── Family system ───────────────────────────────────────────────
create table if not exists public.tayyb2_families (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 20),
  motto text not null default '' check (char_length(motto) <= 60),
  leader_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  total_gifts integer not null default 0 check (total_gifts >= 0),
  created_at timestamptz not null default now()
);
create table if not exists public.tayyb2_family_members (
  family_id uuid not null references public.tayyb2_families (id) on delete cascade,
  user_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('leader', 'member')),
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);

-- ── Game Center ─────────────────────────────────────────────────
create table if not exists public.tayyb2_game_plays (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  game text not null check (game in ('rps', 'dice', 'ludo')),
  bet_coins integer not null default 0 check (bet_coins >= 0),
  result text not null check (result in ('win', 'lose', 'draw', 'bonus')),
  payout_coins integer not null default 0 check (payout_coins >= 0),
  created_at timestamptz not null default now()
);

-- ── Lucky Bag / Treasure Chest ──────────────────────────────────
create table if not exists public.tayyb2_lucky_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  kind text not null check (kind in ('bag', 'chest')),
  claim_date date not null default CURRENT_DATE,
  room_id uuid references public.tayyb2_rooms (id) on delete set null,
  coins_awarded integer not null check (coins_awarded >= 0),
  created_at timestamptz not null default now()
);
create unique index if not exists idx_tayyb2_lucky_bag_day
  on public.tayyb2_lucky_claims (user_id, kind, claim_date) where room_id is null;
create unique index if not exists idx_tayyb2_lucky_chest_room_day
  on public.tayyb2_lucky_claims (user_id, kind, claim_date, room_id) where room_id is not null;

-- ── Notices (Reward Assistant / system messages) ───────────────
create table if not exists public.tayyb2_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  kind text not null default 'reward',
  title text not null,
  body text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ── Room kicks (host/guard moderation) ──────────────────────────
create table if not exists public.tayyb2_room_kicks (
  room_id uuid not null references public.tayyb2_rooms (id) on delete cascade,
  user_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  by_id uuid not null references public.tayyb2_profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

-- ── Columns ─────────────────────────────────────────────────────
alter table public.tayyb2_rooms
  add column if not exists guard_user_id uuid references public.tayyb2_profiles (id) on delete set null;
alter table public.tayyb2_profiles
  add column if not exists heartbeat_xp integer not null default 0 check (heartbeat_xp >= 0);

-- Widen the transaction type list for game + lucky rewards.
alter table public.tayyb2_transactions
  drop constraint if exists tayyb2_transactions_type_check;
alter table public.tayyb2_transactions
  add constraint tayyb2_transactions_type_check
  check (type in ('recharge', 'gift_sent', 'gift_received', 'withdraw', 'checkin',
                  'game_bet', 'game_win', 'lucky_bag', 'lucky_chest'));

-- ── Indexes ─────────────────────────────────────────────────────
create index if not exists idx_tayyb2_posts_created on public.tayyb2_posts (created_at desc);
create index if not exists idx_tayyb2_post_comments_post on public.tayyb2_post_comments (post_id, created_at);
create index if not exists idx_tayyb2_families_leader on public.tayyb2_families (leader_id);
create index if not exists idx_tayyb2_fam_members_user on public.tayyb2_family_members (user_id);
create index if not exists idx_tayyb2_game_plays_user on public.tayyb2_game_plays (user_id, created_at desc);
create index if not exists idx_tayyb2_game_plays_game on public.tayyb2_game_plays (game, created_at desc);
create index if not exists idx_tayyb2_lucky_user on public.tayyb2_lucky_claims (user_id, claim_date desc);
create index if not exists idx_tayyb2_notices_user on public.tayyb2_notices (user_id, created_at desc);

-- ── Realtime: posts + gift transactions (room gift animations) ──
alter publication supabase_realtime add table public.tayyb2_posts;
alter publication supabase_realtime add table public.tayyb2_transactions;

-- ── 1. Dynamic Posts ────────────────────────────────────────────
create or replace function public.tayyb2_create_post(
  p_text text,
  p_topic text,
  p_emoji text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  if p_text is null or char_length(trim(p_text)) < 1 or char_length(p_text) > 500 then
    raise exception 'bad-text';
  end if;
  if p_topic is null or p_topic not in ('Voice Room', 'PK Battle', 'CP Love', 'Music', 'Games', 'Daily Life') then
    p_topic := 'Voice Room';
  end if;
  if p_emoji is null or p_emoji = '' then
    p_emoji := '💬';
  end if;
  insert into public.tayyb2_posts (user_id, text, topic, cover_emoji)
    values (v_uid, trim(p_text), p_topic, p_emoji)
    returning id into v_id;
  return jsonb_build_object('ok', true, 'post_id', v_id);
end
$func$;

create or replace function public.tayyb2_toggle_post_like(p_post_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_liked boolean := false;
  v_count int;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  if not exists (select 1 from public.tayyb2_posts where id = p_post_id) then
    raise exception 'no-post';
  end if;
  if exists (select 1 from public.tayyb2_post_likes where post_id = p_post_id and user_id = v_uid) then
    delete from public.tayyb2_post_likes where post_id = p_post_id and user_id = v_uid;
  else
    insert into public.tayyb2_post_likes (post_id, user_id) values (p_post_id, v_uid);
    v_liked := true;
  end if;
  select count(*) into v_count from public.tayyb2_post_likes where post_id = p_post_id;
  return jsonb_build_object('ok', true, 'liked', v_liked, 'likes', v_count);
end
$func$;

create or replace function public.tayyb2_comment_post(p_post_id uuid, p_text text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  if p_text is null or char_length(trim(p_text)) < 1 or char_length(p_text) > 300 then
    raise exception 'bad-text';
  end if;
  if not exists (select 1 from public.tayyb2_posts where id = p_post_id) then
    raise exception 'no-post';
  end if;
  select display_name into v_name from public.tayyb2_profiles where id = v_uid;
  insert into public.tayyb2_post_comments (post_id, user_id, user_name, text)
    values (p_post_id, v_uid, coalesce(v_name, 'Tayyb 2 User'), trim(p_text))
    returning id into v_id;
  return jsonb_build_object('ok', true, 'comment_id', v_id);
end
$func$;

-- ── 2. Family system ────────────────────────────────────────────
create or replace function public.tayyb2_create_family(p_name text, p_motto text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_fid uuid;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  if p_name is null or char_length(trim(p_name)) < 2 or char_length(p_name) > 20 then
    raise exception 'bad-name';
  end if;
  if exists (select 1 from public.tayyb2_family_members where user_id = v_uid) then
    raise exception 'already-in-family';
  end if;
  insert into public.tayyb2_families (name, motto, leader_id)
    values (trim(p_name), coalesce(trim(p_motto), ''), v_uid)
    returning id into v_fid;
  insert into public.tayyb2_family_members (family_id, user_id, role)
    values (v_fid, v_uid, 'leader');
  return jsonb_build_object('ok', true, 'family_id', v_fid);
exception when unique_violation then
  raise exception 'name-taken';
end
$func$;

create or replace function public.tayyb2_join_family(p_family_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  if not exists (select 1 from public.tayyb2_families where id = p_family_id) then
    raise exception 'no-family';
  end if;
  if exists (select 1 from public.tayyb2_family_members where user_id = v_uid) then
    raise exception 'already-in-family';
  end if;
  insert into public.tayyb2_family_members (family_id, user_id, role)
    values (p_family_id, v_uid, 'member');
  return jsonb_build_object('ok', true);
end
$func$;

create or replace function public.tayyb2_leave_family()
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_fid uuid;
  v_role text;
  v_next uuid;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  select family_id, role into v_fid, v_role
    from public.tayyb2_family_members where user_id = v_uid;
  if v_fid is null then
    raise exception 'not-in-family';
  end if;
  delete from public.tayyb2_family_members where user_id = v_uid;
  if v_role = 'leader' then
    select user_id into v_next from public.tayyb2_family_members
      where family_id = v_fid order by joined_at asc limit 1;
    if v_next is null then
      delete from public.tayyb2_families where id = v_fid;
    else
      update public.tayyb2_family_members set role = 'leader'
        where family_id = v_fid and user_id = v_next;
      update public.tayyb2_families set leader_id = v_next where id = v_fid;
    end if;
  end if;
  return jsonb_build_object('ok', true);
end
$func$;

-- ── 3. Game Center (server-side randomness = real money safety) ─
create or replace function public.tayyb2_play_game(
  p_game text,
  p_bet int,
  p_move int
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_coins int;
  v_bot int;
  v_user int;
  v_result text;
  v_payout int := 0;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  if p_game not in ('rps', 'dice') then
    raise exception 'bad-game';
  end if;
  if p_bet not in (10, 50, 100, 500) then
    raise exception 'bad-bet';
  end if;
  select coins into v_coins from public.tayyb2_profiles where id = v_uid for update;
  if v_coins is null then
    raise exception 'no-profile';
  end if;
  if v_coins < p_bet then
    raise exception 'insufficient-coins';
  end if;

  if p_game = 'rps' then
    if p_move is null or p_move < 0 or p_move > 2 then
      raise exception 'bad-move';
    end if;
    v_bot := floor(random() * 3)::int;
    v_user := p_move;
    -- (user - bot + 3) % 3: 0 draw, 1 win, 2 lose
    if (v_user - v_bot + 3) % 3 = 0 then
      v_result := 'draw'; v_payout := p_bet;
    elsif (v_user - v_bot + 3) % 3 = 1 then
      v_result := 'win'; v_payout := p_bet * 2;
    else
      v_result := 'lose'; v_payout := 0;
    end if;
  else
    v_user := 1 + floor(random() * 6)::int;
    v_bot := 1 + floor(random() * 6)::int;
    if v_user > v_bot then
      v_result := 'win'; v_payout := p_bet * 2;
    elsif v_user = v_bot then
      v_result := 'draw'; v_payout := p_bet;
    else
      v_result := 'lose'; v_payout := 0;
    end if;
  end if;

  update public.tayyb2_profiles
    set coins = coins - p_bet + v_payout, heartbeat_xp = heartbeat_xp + 5
    where id = v_uid;
  insert into public.tayyb2_game_plays (user_id, game, bet_coins, result, payout_coins)
    values (v_uid, p_game, p_bet, v_result, v_payout);
  insert into public.tayyb2_transactions (user_id, type, amount_coins, status)
    values (v_uid, 'game_bet', -p_bet, 'completed');
  if v_payout > 0 then
    insert into public.tayyb2_transactions (user_id, type, amount_coins, status)
      values (v_uid, 'game_win', v_payout, 'completed');
  end if;
  if v_result = 'win' then
    insert into public.tayyb2_notices (user_id, kind, title, body)
      values (v_uid, 'reward', 'Game win! 🎉',
        'You won ' || v_payout || ' coins in ' || upper(p_game) || '.');
  end if;
  return jsonb_build_object(
    'ok', true,
    'result', v_result,
    'user_move', v_user,
    'bot_move', v_bot,
    'payout', v_payout,
    'coins', v_coins - p_bet + v_payout
  );
end
$func$;

-- Ludo is played locally in the app; the win bonus is small and
-- capped at once per day so a faked client report cannot drain coins.
create or replace function public.tayyb2_ludo_bonus()
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_coins int;
  v_claimed boolean;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  select exists (
    select 1 from public.tayyb2_game_plays
    where user_id = v_uid and game = 'ludo' and result = 'bonus'
      and created_at >= date_trunc('day', now())
  ) into v_claimed;
  if v_claimed then
    return jsonb_build_object('ok', false, 'awarded', false, 'reason', 'already-claimed');
  end if;
  select coins into v_coins from public.tayyb2_profiles where id = v_uid for update;
  if v_coins is null then
    raise exception 'no-profile';
  end if;
  update public.tayyb2_profiles
    set coins = coins + 20, heartbeat_xp = heartbeat_xp + 5
    where id = v_uid;
  insert into public.tayyb2_game_plays (user_id, game, bet_coins, result, payout_coins)
    values (v_uid, 'ludo', 0, 'bonus', 20);
  insert into public.tayyb2_transactions (user_id, type, amount_coins, status)
    values (v_uid, 'game_win', 20, 'completed');
  insert into public.tayyb2_notices (user_id, kind, title, body)
    values (v_uid, 'reward', 'Ludo win! 🎉', 'You won the Ludo match — bonus 20 coins.');
  return jsonb_build_object('ok', true, 'awarded', true, 'coins', v_coins + 20);
end
$func$;

-- ── 4. Lucky Bag / Treasure Chest ───────────────────────────────
create or replace function public.tayyb2_lucky_bag(p_kind text, p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_uid uuid := auth.uid();
  v_coins int;
  v_award int;
  v_type text;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  if p_kind not in ('bag', 'chest') then
    raise exception 'bad-kind';
  end if;
  if p_kind = 'chest' then
    if p_room_id is null then
      raise exception 'no-room';
    end if;
    if not exists (select 1 from public.tayyb2_rooms where id = p_room_id and status = 'live') then
      raise exception 'no-room';
    end if;
    v_award := 50 + floor(random() * 151)::int;
    v_type := 'lucky_chest';
  else
    v_award := 10 + floor(random() * 91)::int;
    v_type := 'lucky_bag';
  end if;
  select coins into v_coins from public.tayyb2_profiles where id = v_uid for update;
  if v_coins is null then
    raise exception 'no-profile';
  end if;
  begin
    insert into public.tayyb2_lucky_claims (user_id, kind, room_id, coins_awarded)
      values (v_uid, p_kind, p_room_id, v_award);
  exception when unique_violation then
    raise exception 'already-claimed';
  end;
  update public.tayyb2_profiles
    set coins = coins + v_award, heartbeat_xp = heartbeat_xp + 5
    where id = v_uid;
  insert into public.tayyb2_transactions (user_id, type, amount_coins, room_id, status)
    values (v_uid, v_type, v_award, p_room_id, 'completed');
  insert into public.tayyb2_notices (user_id, kind, title, body)
    values (v_uid, 'reward',
      case when p_kind = 'chest' then 'Treasure Chest! 🎁' else 'Lucky Bag! 🍀' end,
      'You opened the ' || case when p_kind = 'chest' then 'treasure chest' else 'lucky bag' end
        || ' and got ' || v_award || ' coins.');
  return jsonb_build_object('ok', true, 'coins_awarded', v_award, 'coins', v_coins + v_award);
end
$func$;

-- ── 5. Room moderation (host mute/kick, guard) ──────────────────
create or replace function public.tayyb2_room_moderate(
  p_room_id uuid,
  p_target_id uuid,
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
  v_guard_id uuid;
  v_is_host boolean := false;
  v_is_guard boolean := false;
begin
  if v_uid is null then
    raise exception 'not-signed-in';
  end if;
  if p_action not in ('mute', 'unmute', 'kick', 'guard', 'unguard') then
    raise exception 'bad-action';
  end if;
  select host_id, guard_user_id into v_host_id, v_guard_id
    from public.tayyb2_rooms where id = p_room_id and status = 'live';
  if v_host_id is null then
    raise exception 'no-room';
  end if;
  v_is_host := (v_host_id = v_uid);
  v_is_guard := (v_guard_id = v_uid);
  if not v_is_host and not v_is_guard then
    raise exception 'not-moderator';
  end if;
  if p_target_id = v_host_id then
    raise exception 'cannot-moderate-host';
  end if;
  if p_action in ('guard', 'unguard') and not v_is_host then
    raise exception 'host-only';
  end if;

  if p_action = 'mute' then
    update public.tayyb2_room_seats set muted = true
      where room_id = p_room_id and user_id = p_target_id;
  elsif p_action = 'unmute' then
    update public.tayyb2_room_seats set muted = false
      where room_id = p_room_id and user_id = p_target_id;
  elsif p_action = 'kick' then
    delete from public.tayyb2_room_seats
      where room_id = p_room_id and user_id = p_target_id;
    insert into public.tayyb2_room_kicks (room_id, user_id, by_id)
      values (p_room_id, p_target_id, v_uid)
      on conflict do nothing;
  elsif p_action = 'guard' then
    update public.tayyb2_rooms set guard_user_id = p_target_id where id = p_room_id;
  else
    update public.tayyb2_rooms set guard_user_id = null where id = p_room_id;
  end if;
  return jsonb_build_object('ok', true, 'action', p_action);
end
$func$;

-- ── 6. Room seat: kicked users cannot re-take a seat ────────────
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
  if exists (select 1 from public.tayyb2_room_kicks
             where room_id = p_room_id and user_id = v_uid) then
    raise exception 'kicked';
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

-- ── 7. Heartbeat XP + Family gift totals (trigger on money) ─────
create or replace function public.tayyb2_heartbeat_on_txn()
returns trigger
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_fid uuid;
begin
  if new.type in ('gift_sent', 'gift_received') then
    update public.tayyb2_profiles
      set heartbeat_xp = heartbeat_xp + 10
      where id = new.user_id;
  end if;
  if new.type = 'gift_received' and new.amount_diamonds > 0 then
    select family_id into v_fid from public.tayyb2_family_members
      where user_id = new.user_id limit 1;
    if v_fid is not null then
      update public.tayyb2_families
        set total_gifts = total_gifts + new.amount_diamonds
        where id = v_fid;
    end if;
  end if;
  return new;
end
$func$;
drop trigger if exists tayyb2_heartbeat_trg on public.tayyb2_transactions;
create trigger tayyb2_heartbeat_trg
  after insert on public.tayyb2_transactions
  for each row execute function public.tayyb2_heartbeat_on_txn();

-- ── RLS ─────────────────────────────────────────────────────────
alter table public.tayyb2_posts enable row level security;
alter table public.tayyb2_post_likes enable row level security;
alter table public.tayyb2_post_comments enable row level security;
alter table public.tayyb2_families enable row level security;
alter table public.tayyb2_family_members enable row level security;
alter table public.tayyb2_game_plays enable row level security;
alter table public.tayyb2_lucky_claims enable row level security;
alter table public.tayyb2_notices enable row level security;
alter table public.tayyb2_room_kicks enable row level security;

drop policy if exists "tayyb2 posts readable" on public.tayyb2_posts;
create policy "tayyb2 posts readable" on public.tayyb2_posts
  for select using (true);
drop policy if exists "tayyb2 posts own write" on public.tayyb2_posts;
create policy "tayyb2 posts own write" on public.tayyb2_posts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "tayyb2 post likes readable" on public.tayyb2_post_likes;
create policy "tayyb2 post likes readable" on public.tayyb2_post_likes
  for select using (true);
drop policy if exists "tayyb2 post likes own" on public.tayyb2_post_likes;
create policy "tayyb2 post likes own" on public.tayyb2_post_likes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "tayyb2 post comments readable" on public.tayyb2_post_comments;
create policy "tayyb2 post comments readable" on public.tayyb2_post_comments
  for select using (true);
drop policy if exists "tayyb2 post comments own" on public.tayyb2_post_comments;
create policy "tayyb2 post comments own" on public.tayyb2_post_comments
  for insert with check (auth.uid() = user_id);

drop policy if exists "tayyb2 families readable" on public.tayyb2_families;
create policy "tayyb2 families readable" on public.tayyb2_families
  for select using (true);
drop policy if exists "tayyb2 families leader write" on public.tayyb2_families;
create policy "tayyb2 families leader write" on public.tayyb2_families
  for all using (auth.uid() = leader_id) with check (auth.uid() = leader_id);

drop policy if exists "tayyb2 family members readable" on public.tayyb2_family_members;
create policy "tayyb2 family members readable" on public.tayyb2_family_members
  for select using (true);
drop policy if exists "tayyb2 family members own" on public.tayyb2_family_members;
create policy "tayyb2 family members own" on public.tayyb2_family_members
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "tayyb2 game plays own" on public.tayyb2_game_plays;
create policy "tayyb2 game plays own" on public.tayyb2_game_plays
  for select using (auth.uid() = user_id);
drop policy if exists "tayyb2 lucky own" on public.tayyb2_lucky_claims;
create policy "tayyb2 lucky own" on public.tayyb2_lucky_claims
  for select using (auth.uid() = user_id);
drop policy if exists "tayyb2 notices own" on public.tayyb2_notices;
create policy "tayyb2 notices own" on public.tayyb2_notices
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "tayyb2 kicks readable" on public.tayyb2_room_kicks;
create policy "tayyb2 kicks readable" on public.tayyb2_room_kicks
  for select using (true);

-- Gift animations: gift_received rows inside live rooms are public
-- so everyone in the room sees the gift burst, not only the host.
drop policy if exists "tayyb2 txn own" on public.tayyb2_transactions;
create policy "tayyb2 txn own" on public.tayyb2_transactions
  for select using (
    auth.uid() = user_id
    or (type = 'gift_received' and room_id in (
      select id from public.tayyb2_rooms where status = 'live'
    ))
  );

-- ── Grants ──────────────────────────────────────────────────────
grant select, insert, update, delete on public.tayyb2_posts to anon, authenticated;
grant select, insert, delete on public.tayyb2_post_likes to anon, authenticated;
grant select, insert on public.tayyb2_post_comments to anon, authenticated;
grant select, insert, update, delete on public.tayyb2_families to anon, authenticated;
grant select, insert, delete on public.tayyb2_family_members to anon, authenticated;
grant select on public.tayyb2_game_plays to anon, authenticated;
grant select on public.tayyb2_lucky_claims to anon, authenticated;
grant select, update on public.tayyb2_notices to anon, authenticated;
grant select on public.tayyb2_room_kicks to anon, authenticated;
grant execute on function public.tayyb2_create_post(text, text, text) to anon, authenticated;
grant execute on function public.tayyb2_toggle_post_like(uuid) to anon, authenticated;
grant execute on function public.tayyb2_comment_post(uuid, text) to anon, authenticated;
grant execute on function public.tayyb2_create_family(text, text) to anon, authenticated;
grant execute on function public.tayyb2_join_family(uuid) to anon, authenticated;
grant execute on function public.tayyb2_leave_family() to anon, authenticated;
grant execute on function public.tayyb2_play_game(text, int, int) to anon, authenticated;
grant execute on function public.tayyb2_ludo_bonus() to anon, authenticated;
grant execute on function public.tayyb2_lucky_bag(text, uuid) to anon, authenticated;
grant execute on function public.tayyb2_room_moderate(uuid, uuid, text) to anon, authenticated;
grant execute on function public.tayyb2_heartbeat_on_txn() to anon, authenticated;

-- ── Verification ────────────────────────────────────────────────
select 'phase2 tables' as check_name, count(*) as n from information_schema.tables
  where table_schema = 'public' and table_name like 'tayyb2_%';
select 'phase2 rpcs' as check_name, count(*) as n from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname like 'tayyb2_%';
