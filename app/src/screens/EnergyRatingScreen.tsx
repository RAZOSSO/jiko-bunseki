import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ITEMS } from "../data/masters";
import { CATEGORIES } from "../data/masters";
import { saveEnergyRatings } from "../lib/dataStore";
import { useSession } from "../lib/useSession";

// F-V-03（四象限）にはエネルギー軸のデータが必須だが、要件定義書上はエネルギー測定手段が
// 「自己評価スライダー（推奨, F-Q-07）」しかない。フェーズ1でも四象限を機能させるため、
// この入力はここでは必須ステップとして扱う（要件定義書側の優先度見直しは別途要確認）。
//
// 14項目を一度に選ばせると選択が難しいため、質問画面と同じ「1画面1項目」の流れにする。
const LIKERT_LABELS = ["消耗する", "やや消耗する", "どちらでもない", "やや充電される", "充電される"] as const;

export function EnergyRatingScreen() {
  const { categoryId = "" } = useParams();
  const navigate = useNavigate();
  const { session } = useSession();
  const userId = session?.user.id;
  const category = CATEGORIES.find((c) => c.id === categoryId);
  const [index, setIndex] = useState(0);
  const [ratings, setRatings] = useState<Record<string, 1 | 2 | 3 | 4 | 5>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!category) return <p>カテゴリーが見つかりません。</p>;

  const item = ITEMS[index];
  const isLast = index === ITEMS.length - 1;

  async function handleAnswer(value: 1 | 2 | 3 | 4 | 5) {
    const nextRatings = { ...ratings, [item.id]: value };
    setRatings(nextRatings);

    if (!isLast) {
      setIndex(index + 1);
      return;
    }

    if (!userId) return;
    setSubmitting(true);
    setError(null);
    try {
      await saveEnergyRatings(userId, categoryId, nextRatings);
      navigate(`/diagnose/${categoryId}/result`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました。");
      setSubmitting(false);
    }
  }

  return (
    <div className="energy-rating-screen">
      <h2>{category.name}: エネルギー自己評価</h2>
      <p className="progress">
        {index + 1} / {ITEMS.length} 項目
      </p>
      <p className="question-text">
        「{item.name}」に取り組んでいるとき、エネルギーが湧きますか？消耗しますか？
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="likert-options">
        {LIKERT_LABELS.map((label, i) => (
          <button
            key={label}
            type="button"
            disabled={submitting}
            className={ratings[item.id] === i + 1 ? "selected" : ""}
            onClick={() => handleAnswer((i + 1) as 1 | 2 | 3 | 4 | 5)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="question-controls">
        <button type="button" disabled={index === 0 || submitting} onClick={() => setIndex(index - 1)}>
          戻る
        </button>
      </div>
    </div>
  );
}
