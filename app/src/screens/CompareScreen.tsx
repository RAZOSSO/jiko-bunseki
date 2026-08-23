import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ABILITIES, CATEGORIES } from "../data/masters";
import { getItemScores } from "../lib/dataStore";
import { useSession } from "../lib/useSession";
import type { ItemScore } from "../types";

// F-V-06: 2カテゴリーを選んで能力スコアを横比較できる
export function CompareScreen() {
  const { session } = useSession();
  const userId = session?.user.id;
  const [categoryAId, setCategoryAId] = useState(CATEGORIES[0].id);
  const [categoryBId, setCategoryBId] = useState(CATEGORIES[1].id);
  const [scoresA, setScoresA] = useState<ItemScore[]>([]);
  const [scoresB, setScoresB] = useState<ItemScore[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([getItemScores(userId, categoryAId), getItemScores(userId, categoryBId)]).then(([a, b]) => {
      if (cancelled) return;
      setScoresA(a);
      setScoresB(b);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, categoryAId, categoryBId]);

  const categoryA = CATEGORIES.find((c) => c.id === categoryAId)!;
  const categoryB = CATEGORIES.find((c) => c.id === categoryBId)!;

  const hasDataA = scoresA.length > 0;
  const hasDataB = scoresB.length > 0;

  const data = ABILITIES.map((ability) => ({
    name: ability.name,
    [categoryA.name]: scoresA.find((s) => s.itemId === ability.id)?.capability ?? 0,
    [categoryB.name]: scoresB.find((s) => s.itemId === ability.id)?.capability ?? 0,
  }));

  return (
    <div className="compare-screen">
      <h2>比較</h2>
      <div className="compare-selectors">
        <select value={categoryAId} onChange={(e) => setCategoryAId(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <span>×</span>
        <select value={categoryBId} onChange={(e) => setCategoryBId(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p>読み込み中...</p>
      ) : !hasDataA || !hasDataB ? (
        <p>両方のカテゴリーで診断が完了すると比較できます。</p>
      ) : (
        <ResponsiveContainer width="100%" height={360}>
          <BarChart data={data} layout="vertical" margin={{ left: 40 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" domain={[0, 100]} />
            <YAxis type="category" dataKey="name" width={90} />
            <Tooltip />
            <Legend />
            <Bar dataKey={categoryA.name} fill="#4f7cff" />
            <Bar dataKey={categoryB.name} fill="#ff9f4f" />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
