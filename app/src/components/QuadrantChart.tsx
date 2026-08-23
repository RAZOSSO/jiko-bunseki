import {
  CartesianGrid,
  ReferenceLine,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ITEMS } from "../data/masters";
import { QUADRANT_THRESHOLD, getQuadrant } from "../lib/scoring";
import type { ItemScore } from "../types";

const QUADRANT_LABELS: Record<string, string> = {
  core: "伸ばす核",
  overuse: "使いすぎ注意",
  growth: "伸びしろ",
  avoid: "避ける／仕組みで補う",
};

export function QuadrantChart({ scores }: { scores: ItemScore[] }) {
  const data = ITEMS.map((item) => {
    const score = scores.find((s) => s.itemId === item.id);
    const capability = score?.capability ?? 0;
    const energy = score?.energy ?? 0;
    return {
      name: item.name,
      capability,
      energy,
      quadrant: QUADRANT_LABELS[getQuadrant(capability, energy)],
    };
  });

  return (
    <div className="quadrant-chart-wrapper">
      {/* UI原則 7.4節: 色だけで四象限を区別せず、ラベルも併記する */}
      <span className="quadrant-label quadrant-label-top-right">伸ばす核</span>
      <span className="quadrant-label quadrant-label-bottom-right">使いすぎ注意</span>
      <span className="quadrant-label quadrant-label-top-left">伸びしろ</span>
      <span className="quadrant-label quadrant-label-bottom-left">避ける／仕組みで補う</span>

      <ScatterChart width={320} height={320} margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
        <CartesianGrid />
        <XAxis type="number" dataKey="capability" domain={[0, 100]} name="能力" />
        <YAxis type="number" dataKey="energy" domain={[0, 100]} name="エネルギー" />
        <ReferenceLine x={QUADRANT_THRESHOLD} stroke="#999" />
        <ReferenceLine y={QUADRANT_THRESHOLD} stroke="#999" />
        <Tooltip
          cursor={{ strokeDasharray: "3 3" }}
          content={({ payload }) => {
            if (!payload || payload.length === 0) return null;
            const p = payload[0].payload as (typeof data)[number];
            return (
              <div className="quadrant-tooltip">
                <strong>{p.name}</strong>
                <div>
                  能力 {p.capability} / エネルギー {p.energy}
                </div>
                <div>{p.quadrant}</div>
              </div>
            );
          }}
        />
        <Scatter data={data} fill="#4f7cff" />
      </ScatterChart>
    </div>
  );
}
