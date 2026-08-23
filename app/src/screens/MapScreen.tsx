import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CATEGORIES } from "../data/masters";
import { getItemScores } from "../lib/dataStore";
import { useSession } from "../lib/useSession";
import { AbilityRadar } from "../components/AbilityRadar";
import { QuadrantChart } from "../components/QuadrantChart";
import type { ItemScore } from "../types";

export function MapScreen() {
  const { session } = useSession();
  const userId = session?.user.id;
  const [selectedCategoryId, setSelectedCategoryId] = useState(CATEGORIES[0].id);
  const [scores, setScores] = useState<ItemScore[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    getItemScores(userId, selectedCategoryId).then((result) => {
      if (cancelled) return;
      setScores(result);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, selectedCategoryId]);

  const hasData = scores.length > 0;

  return (
    <div className="map-screen">
      <div className="category-chips">
        {CATEGORIES.map((category) => (
          <button
            key={category.id}
            className={category.id === selectedCategoryId ? "chip chip-active" : "chip"}
            onClick={() => setSelectedCategoryId(category.id)}
          >
            {category.name}
          </button>
        ))}
      </div>

      {loading ? (
        <p>読み込み中...</p>
      ) : hasData ? (
        <>
          <AbilityRadar scores={scores} />
          <QuadrantChart scores={scores} />
        </>
      ) : (
        <div className="empty-state">
          <p>このカテゴリーはまだ診断していません。</p>
          <Link to="/diagnose" className="button-link">
            診断をはじめる
          </Link>
        </div>
      )}

      <div className="actions-row">
        <Link to="/compare" className="button-link button-link-secondary">
          比較する
        </Link>
        <Link to="/trend" className="button-link button-link-secondary">
          推移を見る
        </Link>
        <Link to="/report" className="button-link button-link-secondary">
          レポートを見る
        </Link>
      </div>
    </div>
  );
}
