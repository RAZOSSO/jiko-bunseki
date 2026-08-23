import { describe, expect, it } from "vitest";
import {
  calculateScore,
  episodeScoreFromDeltaSum,
  getQuadrant,
  questionScoreFromAnswer,
} from "./scoring";

describe("calculateScore", () => {
  it("質問のみの場合は質問得点が100%になる（要件定義書6.5節の例）", () => {
    expect(calculateScore({ question: 80 })).toBe(80);
  });

  it("質問+自己評価の場合は自己評価57%・質問43%相当になる（要件定義書6.5節の例）", () => {
    // 自己評価100・質問0 → 0.4/(0.4+0.3)=57.1% 分の100 = 57
    expect(calculateScore({ selfRating: 100, question: 0 })).toBe(57);
  });

  it("3要素すべて揃っている場合は加重平均になる", () => {
    expect(calculateScore({ selfRating: 100, question: 100, episode: 100 })).toBe(100);
    expect(calculateScore({ selfRating: 0, question: 0, episode: 0 })).toBe(0);
  });

  it("要素が1つもない場合は0を返す", () => {
    expect(calculateScore({})).toBe(0);
  });

  it("0-100の範囲にクランプされる", () => {
    expect(calculateScore({ selfRating: 100, question: 100, episode: 100 })).toBeLessThanOrEqual(100);
  });
});

describe("questionScoreFromAnswer", () => {
  it("5件法(1-5)を0-100に変換する", () => {
    expect(questionScoreFromAnswer(1)).toBe(0);
    expect(questionScoreFromAnswer(3)).toBe(50);
    expect(questionScoreFromAnswer(5)).toBe(100);
  });
});

describe("episodeScoreFromDeltaSum", () => {
  it("delta合計が0なら中央値50になる", () => {
    expect(episodeScoreFromDeltaSum(0)).toBe(50);
  });

  it("delta合計は±20でクリップされる（F-E-05）", () => {
    expect(episodeScoreFromDeltaSum(1000)).toBe(70);
    expect(episodeScoreFromDeltaSum(-1000)).toBe(30);
  });
});

describe("getQuadrant", () => {
  it("能力・エネルギーともに閾値以上なら「伸ばす核」", () => {
    expect(getQuadrant(60, 60)).toBe("core");
  });

  it("能力が閾値以上・エネルギーが閾値未満なら「使いすぎ注意」", () => {
    expect(getQuadrant(80, 30)).toBe("overuse");
  });

  it("能力が閾値未満・エネルギーが閾値以上なら「伸びしろ」", () => {
    expect(getQuadrant(30, 80)).toBe("growth");
  });

  it("両方閾値未満なら「避ける／仕組みで補う」", () => {
    expect(getQuadrant(30, 30)).toBe("avoid");
  });
});
