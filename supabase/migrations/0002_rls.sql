-- 8.3節・9.4節（N-SEC-01）: 行レベルで本人データのみ参照可能にする

-- マスタ系（categories, ability_value_items, questions）: 認証済みユーザーは全件参照可、
-- システムのマイグレーション（service_role）以外は書き込み不可。
alter table categories enable row level security;
alter table ability_value_items enable row level security;
alter table questions enable row level security;

create policy "categories select" on categories
  for select to authenticated
  using (is_system or user_id = auth.uid());

create policy "ability_value_items select" on ability_value_items
  for select to authenticated
  using (true);

create policy "questions select" on questions
  for select to authenticated
  using (true);

-- ユーザー所有データ: 本人のみ CRUD 可
alter table assessment_sessions enable row level security;
create policy "assessment_sessions all" on assessment_sessions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

alter table answers enable row level security;
create policy "answers all" on answers
  for all to authenticated
  using (exists (
    select 1 from assessment_sessions s
    where s.id = answers.session_id and s.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from assessment_sessions s
    where s.id = answers.session_id and s.user_id = auth.uid()
  ));

alter table self_ratings enable row level security;
create policy "self_ratings all" on self_ratings
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

alter table episodes enable row level security;
create policy "episodes all" on episodes
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

alter table episode_tags enable row level security;
create policy "episode_tags all" on episode_tags
  for all to authenticated
  using (exists (
    select 1 from episodes e
    where e.id = episode_tags.episode_id and e.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from episodes e
    where e.id = episode_tags.episode_id and e.user_id = auth.uid()
  ));

alter table score_snapshots enable row level security;
create policy "score_snapshots all" on score_snapshots
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
