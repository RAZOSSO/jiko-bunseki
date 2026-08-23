import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CATEGORIES, ITEMS } from "../data/masters";
import { listScoreSnapshots, type ScoreSnapshotPoint } from "../lib/dataStore";
import { useSession } from "../lib/useSession";

// F-V-08: 再診断後、項目ごとの推移グラフを見られる
export function TrendScreen() {
  const { session } = useSession();
  const userId = session?.user.id;
  const [categoryId, setCategoryId] = useState(CATEGORIES[0].id);
  const [itemId, setItemId] = useState(ITEMS[0].id);
  const [snapshots, setSnapshots] = useState<ScoreSnapshotPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    listScoreSnapshots(userId, categoryId).then((result) => {
      if (cancelled) return;
      setSnapshots(result);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, categoryId]);

  const data = useMemo(() => {
    return snapshots
      .filter((s) => s.itemId === itemId)
      .map((s) => ({
        date: s.calculatedAt.slice(0, 10),
        能力: s.capability,
        エネルギー: s.energy,
      }));
  }, [snapshots, itemId]);

  return (
    <div className="trend-screen">
      <h2>推移</h2>
      <p className="hint">再診断を重ねると、項目ごとのスコア推移がここに表示されます。</p>

      <div className="category-chips">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            className={c.id === categoryId ? "chip chip-active" : "chip"}
            onClick={() => setCategoryId(c.id)}
          >
            {c.name}
          </button>
        ))}
      </div>

      <label htmlFor="trend-item">項目</label>
      <select id="trend-item" value={itemId} onChange={(e) => setItemId(e.target.value)}>
        {ITEMS.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>

      {loading ? (
        <p>読み込み中...</p>
      ) : data.length === 0 ? (
        <p>この項目の推移データはまだありません（同じカテゴリーを再診断すると記録されます）。</p>
      ) : (
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={data} margin={{ left: 8, right: 8 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" />
            <YAxis domain={[0, 100]} />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="能力" stroke="#4f7cff" />
            <Line type="monotone" dataKey="エネルギー" stroke="#ff9f4f" />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
