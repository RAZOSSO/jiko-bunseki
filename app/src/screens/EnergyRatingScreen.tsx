import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ITEMS } from "../data/masters";
import { CATEGORIES } from "../data/masters";
import { saveEnergyRatings } from "../lib/dataStore";
import { useSession } from "../lib/useSession";

// F-V-03（四象限）にはエネルギー軸のデータが必須だが、要件定義書上はエネルギー測定手段が
// 「自己評価スライダー（推奨, F-Q-07）」しかない。フェーズ1でも四象限を機能させるため、
// この入力はここでは必須ステップとして扱う（要件定義書側の優先度見直しは別途要確認）。
const LIKERT_LABELS = ["消耗する", "やや消耗する", "どちらでもない", "やや充電される", "充電される"] as const;

export function EnergyRatingScreen() {
  const { categoryId = "" } = useParams();
  const navigate = useNavigate();
  const { session } = useSession();
  const userId = session?.user.id;
  const category = CATEGORIES.find((c) => c.id === categoryId);
  const [ratings, setRatings] = useState<Record<string, 1 | 2 | 3 | 4 | 5>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allAnswered = useMemo(() => ITEMS.every((item) => ratings[item.id] !== undefined), [ratings]);

  if (!category) return <p>カテゴリーが見つかりません。</p>;

  async function handleSubmit() {
    if (!userId) return;
    setSubmitting(true);
    setError(null);
    try {
      await saveEnergyRatings(userId, categoryId, ratings);
      navigate(`/diagnose/${categoryId}/result`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました。");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="energy-rating-screen">
      <h2>{category.name}: エネルギー自己評価</h2>
      <p>それぞれの項目について、取り組んでいるときにエネルギーが湧くか、消耗するかを選んでください。</p>
      {ITEMS.map((item) => (
        <div key={item.id} className="energy-rating-row">
          <span>{item.name}</span>
          <div className="likert-options">
            {LIKERT_LABELS.map((label, i) => (
              <button
                key={label}
                type="button"
                className={ratings[item.id] === i + 1 ? "selected" : ""}
                onClick={() => setRatings((prev) => ({ ...prev, [item.id]: (i + 1) as 1 | 2 | 3 | 4 | 5 }))}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
      <button type="button" className="button-primary" disabled={!allAnswered || submitting} onClick={handleSubmit}>
        診断を完了する
      </button>
    </div>
  );
}
