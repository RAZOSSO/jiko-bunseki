-- 基本的欲求診断（グラッサーの選択理論: 生存/愛・所属/力/自由/楽しみ、各0-5）を参考情報として保持する

alter table user_traits add column basic_needs jsonb;
