// 「基本的欲求診断」（グラッサーの選択理論: 生存/愛・所属/力/自由/楽しみ、各0-5点）から
// 各能力・価値観項目への影響を推定する簡易ヒューリスティック。MBTIと同様、あくまで参考情報。

export const BASIC_NEED_KEYS = ["survival", "love", "power", "freedom", "fun"] as const;
export type BasicNeedKey = (typeof BASIC_NEED_KEYS)[number];

export const BASIC_NEED_LABELS: Record<BasicNeedKey, string> = {
  survival: "生存",
  love: "愛/所属",
  power: "力",
  freedom: "自由",
  fun: "楽しみ",
};

export type BasicNeedScores = Record<BasicNeedKey, number>; // 各0-5

// 各項目に影響する欲求とその重み。ここに登場しない項目（主に能力系）はこの診断からは影響を受けない
const ITEM_NEED_WEIGHTS: Record<string, Partial<Record<BasicNeedKey, number>>> = {
  "A-04": { fun: 10 }, // 創造・発想
  "A-07": { power: 10 }, // リード・推進
  "V-01": { freedom: 20 }, // 自律・自由度
  "V-02": { power: 10, fun: 10 }, // 成長・習得
  "V-03": { survival: 20 }, // 安定・安心
  "V-04": { power: 15 }, // 影響・貢献
  "V-05": { power: 15, love: 5 }, // 承認・評価
  "V-06": { love: 20 }, // 関係・調和
};

function clamp0to100(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

// この項目にひもづく欲求がなければ undefined（=このスコアはブレンドから除外される）
export function scoreFromBasicNeeds(needs: BasicNeedScores, itemId: string): number | undefined {
  const weights = ITEM_NEED_WEIGHTS[itemId];
  if (!weights) return undefined;

  let weightedSum = 0;
  let totalWeight = 0;
  for (const key of Object.keys(weights) as BasicNeedKey[]) {
    const needScore = needs[key];
    if (needScore === undefined) continue;
    const weight = weights[key]!;
    weightedSum += (needScore / 5) * 100 * weight;
    totalWeight += weight;
  }

  if (totalWeight === 0) return undefined;
  return clamp0to100(weightedSum / totalWeight);
}

// 基本的欲求診断だけから、他の参考情報がなくても読める特徴の文章を生成する
export function describeBasicNeedsCharacteristics(needs: BasicNeedScores): string {
  const entries = BASIC_NEED_KEYS.map((key) => ({ key, value: needs[key] })).sort((a, b) => b.value - a.value);
  const high = entries.filter((e) => e.value >= 4).map((e) => BASIC_NEED_LABELS[e.key]);
  const low = entries.filter((e) => e.value <= 1).map((e) => BASIC_NEED_LABELS[e.key]);

  const lines = ["【基本的欲求診断】の傾向"];
  if (high.length > 0) {
    lines.push(`「${high.join("」「")}」を大事にする欲求が強く出ています。ここが満たされないとストレスを感じやすい一方、満たされると力を発揮しやすい領域です。`);
  }
  if (low.length > 0) {
    lines.push(`「${low.join("」「")}」への欲求は控えめなので、無理に追い求めなくても満たされやすく、こだわりも少なめだと考えられます。`);
  }
  if (high.length === 0 && low.length === 0) {
    lines.push("特に突出した欲求はなく、5つのバランスが取れたタイプです。");
  }

  return lines.join("\n");
}
