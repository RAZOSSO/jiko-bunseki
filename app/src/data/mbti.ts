// MBTIタイプから各能力・価値観項目への影響を推定する簡易ヒューリスティック。
// 心理測定として検証されたものではなく、あくまで「参考情報」としての粗い目安。
// 4文字それぞれの傾向（E/I, S/N, T/F, J/P）に対応する項目ごとの補正値を足し合わせ、
// 基準値50からの増減として0-100スコアに変換する。

export const MBTI_TYPES = [
  "INTJ", "INTP", "ENTJ", "ENTP",
  "INFJ", "INFP", "ENFJ", "ENFP",
  "ISTJ", "ISFJ", "ESTJ", "ESFJ",
  "ISTP", "ISFP", "ESTP", "ESFP",
] as const;

export type MbtiType = (typeof MBTI_TYPES)[number];

type Letter = "E" | "I" | "S" | "N" | "T" | "F" | "J" | "P";

const ITEM_LETTER_DELTAS: Record<string, Partial<Record<Letter, number>>> = {
  "A-01": { T: 15, F: -5, N: 5 }, // 思考・分析
  "A-02": { J: 15, P: -10, S: 5 }, // 実行・完遂
  "A-03": { E: 15, I: -5, F: 10 }, // 対人・伝達
  "A-04": { N: 15, S: -10, P: 10 }, // 創造・発想
  "A-05": { N: 10, P: 10, S: -5 }, // 学習・適応
  "A-06": { J: 15, S: 10, P: -10 }, // 整理・仕組み化
  "A-07": { E: 15, T: 5, J: 5 }, // リード・推進
  "A-08": { T: 5, J: 5 }, // ストレス耐性
  "V-01": { I: 10, P: 15 }, // 自律・自由度
  "V-02": { N: 10, T: 5 }, // 成長・習得
  "V-03": { S: 15, J: 10 }, // 安定・安心
  "V-04": { E: 5, F: 5, J: 5 }, // 影響・貢献
  "V-05": { F: 10, E: 5 }, // 承認・評価
  "V-06": { F: 15, E: 10, I: -5 }, // 関係・調和
};

function clamp0to100(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function scoreFromMbtiType(mbtiType: MbtiType, itemId: string): number {
  const letters = mbtiType.split("") as Letter[];
  const deltas = ITEM_LETTER_DELTAS[itemId] ?? {};
  const total = letters.reduce((sum, letter) => sum + (deltas[letter] ?? 0), 0);
  return clamp0to100(50 + total);
}
