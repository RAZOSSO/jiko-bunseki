-- MBTIタイプなど外部診断結果を「参考情報」として保持するテーブル（ユーザーごとに1件）

create table user_traits (
  user_id uuid primary key references auth.users(id),
  mbti_type text check (mbti_type in (
    'INTJ','INTP','ENTJ','ENTP','INFJ','INFP','ENFJ','ENFP',
    'ISTJ','ISFJ','ESTJ','ESFJ','ISTP','ISFP','ESTP','ESFP'
  )),
  updated_at timestamptz not null default now()
);

alter table user_traits enable row level security;

create policy "user_traits all" on user_traits
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
