import type { AbilityValueItem } from "../types";

// MBTIタイプから各能力・価値観項目への影響を推定する簡易ヒューリスティック。
// 心理測定として検証されたものではなく、あくまで「参考情報」としての粗い目安。
// 4文字それぞれの傾向（E/I, S/N, T/F, J/P）に対応する項目ごとの補正値を足し合わせ、
// 基準値50からの増減として0-100スコアに変換する。
//
// MBTI単体（本診断や基本的欲求と統合しなくても）でも、選んだ瞬間に特徴を文章で読めるようにする。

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

const LETTER_TRAIT_SENTENCES: Record<Letter, string> = {
  E: "人と関わりながらエネルギーを得るタイプで、外に向けて発信したり周囲を巻き込んだりするのが得意です。",
  I: "一人の時間でエネルギーを充電するタイプで、じっくり考えてから動くのが得意です。",
  S: "現実的で具体的な情報を重視し、着実に物事を進めるのが得意です。",
  N: "可能性やパターンに目が向きやすく、新しい発想や工夫を生み出すのが得意です。",
  T: "論理と分析を重視し、筋道立てて判断するのが得意です。",
  F: "人の気持ちや関係性を重視し、共感しながら物事を進めるのが得意です。",
  J: "計画的に物事を進め、決めたことをやり遂げるのが得意です。",
  P: "柔軟に対応し、状況に応じて臨機応変に動くのが得意です。",
};

// MBTIタイプだけから、本診断や他の参考情報がなくても読める特徴の文章を生成する
export function describeMbtiCharacteristics(mbtiType: MbtiType, items: AbilityValueItem[]): string {
  const letters = mbtiType.split("") as Letter[];
  const traitSentences = letters.map((l) => LETTER_TRAIT_SENTENCES[l]).join("");

  const itemScores = items
    .map((item) => ({ item, score: scoreFromMbtiType(mbtiType, item.id) }))
    .sort((a, b) => b.score - a.score);

  const strengths = itemScores.filter((s) => s.score >= 65).slice(0, 3);
  const watchOuts = [...itemScores].reverse().filter((s) => s.score <= 40).slice(0, 2);

  const lines = [`【${mbtiType}】の傾向`, traitSentences];
  if (strengths.length > 0) {
    lines.push(`特に「${strengths.map((s) => s.item.name).join("」「")}」の面で強みが出やすいタイプです。`);
  }
  if (watchOuts.length > 0) {
    lines.push(`一方で「${watchOuts.map((s) => s.item.name).join("」「")}」は意識して補うとバランスが良くなりそうです。`);
  }

  return lines.join("\n");
}

const LETTER_CAREER_ADVICE: Record<Letter, string> = {
  E: "人と関わる場面が多い仕事・役割の方が力を発揮しやすいでしょう。",
  I: "一人で集中できる時間や環境を確保できる仕事・役割が向いています。",
  S: "手順や現場の実務が明確な仕事、着実に積み上げる役割に向いています。",
  N: "新しい企画やアイデアが求められる仕事、変化の多い環境で力を発揮しやすいでしょう。",
  T: "分析や意思決定が求められる役割、論理的な説明が重視される仕事に向いています。",
  F: "人のサポートやチームの調整が求められる役割に向いています。",
  J: "計画性や締め切り管理が求められる仕事、責任者的な立場に向いています。",
  P: "変化に対応しながら進める仕事、決まりきったルーティンが少ない環境に向いています。",
};

// 将来（キャリア・役割選び）に向けた助言。診断結果と合わせてレポートで使う
export function mbtiCareerAdvice(mbtiType: MbtiType): string {
  const letters = mbtiType.split("") as Letter[];
  return letters.map((l) => LETTER_CAREER_ADVICE[l]).join("");
}
