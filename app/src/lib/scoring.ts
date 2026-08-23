// 要件定義書 6.5節（F-S-04, F-S-05）に基づくスコア算出。係数は9.5節の方針に従いここに集約する。

export const SCORE_WEIGHTS = {
  selfRating: 0.4,
  question: 0.3,
  episode: 0.3,
  // MBTI・基本的欲求診断等の外部診断は「参考情報」の位置づけとして低めの重みでブレンドする（存在する場合のみ）
  mbti: 0.15,
  basicNeeds: 0.15,
} as const;

export const QUADRANT_THRESHOLD = 60;

// F-E-05: 1項目あたりのエピソード由来delta合計の上限
export const EPISODE_ITEM_CAP = 20;

export type Quadrant = "core" | "overuse" | "growth" | "avoid";

interface ScoreComponents {
  selfRating?: number; // 0-100
  question?: number; // 0-100
  episode?: number; // 0-100（episodeScoreFromDeltaSum で変換した値）
  mbti?: number; // 0-100（scoreFromMbtiType で変換した値。参考情報）
  basicNeeds?: number; // 0-100（scoreFromBasicNeeds で変換した値。参考情報）
}

function clamp0to100(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

// F-S-04: 存在する要素だけで再正規化する
export function calculateScore(components: ScoreComponents): number {
  const entries = (Object.keys(SCORE_WEIGHTS) as (keyof typeof SCORE_WEIGHTS)[])
    .map((key) => ({ value: components[key], weight: SCORE_WEIGHTS[key] as number }))
    .filter((e) => e.value !== undefined) as { value: number; weight: number }[];

  if (entries.length === 0) return 0;

  const totalWeight = entries.reduce((sum, e) => sum + e.weight, 0);
  const weightedSum = entries.reduce((sum, e) => sum + e.value * e.weight, 0);

  return clamp0to100(weightedSum / totalWeight);
}

// 5件法の回答（1-5）を0-100スケールに変換する。逆転項目（polarity=-1）は反転させる
export function questionScoreFromAnswer(likertValue: 1 | 2 | 3 | 4 | 5, polarity: 1 | -1 = 1): number {
  const normalized = polarity === 1 ? likertValue : 6 - likertValue;
  return ((normalized - 1) / 4) * 100;
}

// F-S-05はエピソードを加減算(delta)としているが、F-S-04は0-100点同士の加重平均を前提とする。
// 両者を橋渡しするため、delta合計（±EPISODE_ITEM_CAPでクリップ）を中央値50からのオフセットとして
// 0-100スケールのエピソードスコアに変換してからブレンドする。
export function episodeScoreFromDeltaSum(deltaSum: number): number {
  const clipped = Math.max(-EPISODE_ITEM_CAP, Math.min(EPISODE_ITEM_CAP, deltaSum));
  return clamp0to100(50 + clipped);
}

// F-V-04: 四象限判定
export function getQuadrant(
  capability: number,
  energy: number,
  threshold: number = QUADRANT_THRESHOLD
): Quadrant {
  if (capability >= threshold && energy >= threshold) return "core";
  if (capability >= threshold && energy < threshold) return "overuse";
  if (capability < threshold && energy >= threshold) return "growth";
  return "avoid";
}
