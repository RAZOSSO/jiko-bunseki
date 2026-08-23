import type { AbilityValueItem, Category } from "../types";

// 要件定義書 6.3節
export const ABILITIES: AbilityValueItem[] = [
  { id: "A-01", type: "ability", name: "思考・分析", definition: "分解、仮説、判断の精度" },
  { id: "A-02", type: "ability", name: "実行・完遂", definition: "着手し、期限までに終わらせる力" },
  { id: "A-03", type: "ability", name: "対人・伝達", definition: "説明、傾聴、調整" },
  { id: "A-04", type: "ability", name: "創造・発想", definition: "新しい切り口、試作" },
  { id: "A-05", type: "ability", name: "学習・適応", definition: "未知の習得、方針転換" },
  { id: "A-06", type: "ability", name: "整理・仕組み化", definition: "情報整理、再現可能な手順化" },
  { id: "A-07", type: "ability", name: "リード・推進", definition: "方向づけ、巻き込み、前進させる力" },
  { id: "A-08", type: "ability", name: "ストレス耐性", definition: "負荷下でも破綻しにくい度" },
];

export const VALUES: AbilityValueItem[] = [
  { id: "V-01", type: "value", name: "自律・自由度", definition: "自分で決められること" },
  { id: "V-02", type: "value", name: "成長・習得", definition: "上手くなること自体の価値" },
  { id: "V-03", type: "value", name: "安定・安心", definition: "予測可能性、安全" },
  { id: "V-04", type: "value", name: "影響・貢献", definition: "他者や成果へのインパクト" },
  { id: "V-05", type: "value", name: "承認・評価", definition: "認められ方、フィードバック" },
  { id: "V-06", type: "value", name: "関係・調和", definition: "つながり、衝突の少なさ" },
];

export const ITEMS: AbilityValueItem[] = [...ABILITIES, ...VALUES];

// 要件定義書 6.1節。is_system=true の固定4カテゴリー（O-03確定）
export const CATEGORIES: Category[] = [
  { id: "work", name: "仕事", sortOrder: 1, isSystem: true },
  { id: "life", name: "日常", sortOrder: 2, isSystem: true },
  { id: "study", name: "学習", sortOrder: 3, isSystem: true },
  { id: "relationship", name: "人間関係", sortOrder: 4, isSystem: true },
];
