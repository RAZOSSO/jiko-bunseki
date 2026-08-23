import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { ABILITIES } from "../data/masters";
import type { ItemScore } from "../types";

export function AbilityRadar({ scores }: { scores: ItemScore[] }) {
  const data = ABILITIES.map((ability) => {
    const score = scores.find((s) => s.itemId === ability.id);
    return { name: ability.name, capability: score?.capability ?? 0 };
  });

  return (
    <ResponsiveContainer width="100%" height={300}>
      <RadarChart data={data}>
        <PolarGrid />
        <PolarAngleAxis dataKey="name" />
        <PolarRadiusAxis domain={[0, 100]} />
        <Radar name="能力" dataKey="capability" fill="#4f7cff" fillOpacity={0.4} stroke="#4f7cff" />
      </RadarChart>
    </ResponsiveContainer>
  );
}
