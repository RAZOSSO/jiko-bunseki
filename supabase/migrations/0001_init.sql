-- 要件定義書 8.1節のデータモデルに対応する初期スキーマ

create extension if not exists "pgcrypto";

-- マスタ: カテゴリー（F-CAT-01, O-03: フェーズ1はis_system=trueの4件固定）
create table categories (
  id text primary key,
  name text not null,
  sort_order int not null,
  is_system boolean not null default true,
  user_id uuid references auth.users(id) -- 将来のユーザー追加用（F-CAT-05）。フェーズ1は常にnull
);

-- マスタ: 能力・価値観（6.3節）
create table ability_value_items (
  id text primary key, -- A-01..A-08, V-01..V-06
  type text not null check (type in ('ability', 'value')),
  name text not null,
  definition text not null
);

-- マスタ: 質問（F-Q-02, F-Q-06）
create table questions (
  id text primary key,
  category_id text not null references categories(id),
  text text not null,
  maps_to_item_id text not null references ability_value_items(id),
  polarity smallint not null default 1 check (polarity in (1)) -- フェーズ1は逆転項目なし
);

-- 診断セッション（F-Q-01, F-Q-05, F-Q-08）
create table assessment_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  category_id text not null references categories(id),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed'))
);

create index on assessment_sessions (user_id, category_id);

-- 質問への回答（F-Q-02）
create table answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references assessment_sessions(id) on delete cascade,
  question_id text not null references questions(id),
  value smallint not null check (value between 1 and 5)
);

create index on answers (session_id);

-- 自己評価スライダー（F-Q-07）
create table self_ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  category_id text not null references categories(id),
  item_id text not null references ability_value_items(id),
  capability smallint not null check (capability between 0 and 100),
  energy smallint not null check (energy between 0 and 100),
  updated_at timestamptz not null default now(),
  unique (user_id, category_id, item_id)
);

-- エピソード（F-E-01, フェーズ2）
create table episodes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  category_id text not null references categories(id),
  date date not null,
  body text not null,
  created_at timestamptz not null default now()
);

create index on episodes (user_id, category_id);

-- エピソードのタグ付け（F-E-02, F-E-05: deltaは段階選択、項目ごと±20クリップはアプリ側で適用）
create table episode_tags (
  episode_id uuid not null references episodes(id) on delete cascade,
  item_id text not null references ability_value_items(id),
  capability_delta smallint not null check (capability_delta in (-10, -6, -3, 0, 3, 6, 10)),
  energy_delta smallint not null check (energy_delta in (-10, -6, -3, 0, 3, 6, 10)),
  primary key (episode_id, item_id)
);

-- 再診断時のスナップショット（フェーズ3, F-V-08）
create table score_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  category_id text not null references categories(id),
  item_id text not null references ability_value_items(id),
  capability smallint not null check (capability between 0 and 100),
  energy smallint not null check (energy between 0 and 100),
  confidence text check (confidence in ('low', 'mid', 'high')),
  calculated_at timestamptz not null default now()
);

create index on score_snapshots (user_id, category_id, item_id, calculated_at);
