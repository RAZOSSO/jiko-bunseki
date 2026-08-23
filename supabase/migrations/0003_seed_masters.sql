-- 6.1節・6.3節のマスタデータ投入

insert into categories (id, name, sort_order, is_system) values
  ('work', '仕事', 1, true),
  ('life', '日常', 2, true),
  ('study', '学習', 3, true),
  ('relationship', '人間関係', 4, true);

insert into ability_value_items (id, type, name, definition) values
  ('A-01', 'ability', '思考・分析', '分解、仮説、判断の精度'),
  ('A-02', 'ability', '実行・完遂', '着手し、期限までに終わらせる力'),
  ('A-03', 'ability', '対人・伝達', '説明、傾聴、調整'),
  ('A-04', 'ability', '創造・発想', '新しい切り口、試作'),
  ('A-05', 'ability', '学習・適応', '未知の習得、方針転換'),
  ('A-06', 'ability', '整理・仕組み化', '情報整理、再現可能な手順化'),
  ('A-07', 'ability', 'リード・推進', '方向づけ、巻き込み、前進させる力'),
  ('A-08', 'ability', 'ストレス耐性', '負荷下でも破綻しにくい度'),
  ('V-01', 'value', '自律・自由度', '自分で決められること'),
  ('V-02', 'value', '成長・習得', '上手くなること自体の価値'),
  ('V-03', 'value', '安定・安心', '予測可能性、安全'),
  ('V-04', 'value', '影響・貢献', '他者や成果へのインパクト'),
  ('V-05', 'value', '承認・評価', '認められ方、フィードバック'),
  ('V-06', 'value', '関係・調和', 'つながり、衝突の少なさ');
