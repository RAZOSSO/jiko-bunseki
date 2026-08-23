import { ITEMS } from "../data/masters";
import { getQuadrant, type Quadrant } from "./scoring";
import type { ItemScore } from "../types";

// F-R-05: テンプレートベース（ルールベース）。外部LLM APIへは一切送信しない。

function itemName(id: string): string {
  return ITEMS.find((i) => i.id === id)?.name ?? id;
}

function names(scores: ItemScore[]): string {
  return scores.map((s) => itemName(s.itemId)).join("、");
}

// F-R-01: 自己評価（エネルギー）は高いが、エピソードによる裏付け（確信度）が薄い項目
export function findGapItems(scores: ItemScore[]): ItemScore[] {
  return scores.filter((s) => s.energy >= 70 && s.confidence === "mid");
}

function groupByQuadrant(scores: ItemScore[]): Record<Quadrant, ItemScore[]> {
  const groups: Record<Quadrant, ItemScore[]> = { core: [], overuse: [], growth: [], avoid: [] };
  for (const score of scores) {
    groups[getQuadrant(score.capability, score.energy)].push(score);
  }
  return groups;
}

// F-R-02: カテゴリー別に、伸ばす核／注意／伸びしろ／回避を文章化する
export function generateReportText(categoryName: string, scores: ItemScore[]): string {
  if (scores.length === 0) {
    return `${categoryName}はまだ診断が完了していないため、レポートを生成できません。`;
  }

  const groups = groupByQuadrant(scores);
  const lines: string[] = [`【${categoryName}】自己分析レポート`, ""];

  if (groups.core.length > 0) {
    lines.push(`■ 伸ばす核（能力・エネルギーともに高い）: ${names(groups.core)}`);
    lines.push("得意で、やっていて充実感がある領域です。積極的に機会を増やすとよいでしょう。");
    lines.push("");
  }
  if (groups.overuse.length > 0) {
    lines.push(`■ 使いすぎ注意（能力は高いがエネルギーは低い）: ${names(groups.overuse)}`);
    lines.push("できてしまうがゆえに任されやすく、消耗しやすい領域です。ペース配分に注意しましょう。");
    lines.push("");
  }
  if (groups.growth.length > 0) {
    lines.push(`■ 伸びしろ（エネルギーは高いが能力はこれから）: ${names(groups.growth)}`);
    lines.push("意欲はあるので、経験を積むことで伸ばしやすい領域です。");
    lines.push("");
  }
  if (groups.avoid.length > 0) {
    lines.push(`■ 避ける／仕組みで補う（能力・エネルギーともに低い）: ${names(groups.avoid)}`);
    lines.push("無理に頑張るより、他者に任せる・仕組み化するなどの工夫が向いています。");
    lines.push("");
  }

  const gaps = findGapItems(scores);
  if (gaps.length > 0) {
    lines.push(`■ 自己評価は高いが根拠が薄い項目: ${names(gaps)}`);
    lines.push("エピソードを記録すると、確信度を高められます。");
    lines.push("");
  }

  return lines.join("\n").trim();
}
