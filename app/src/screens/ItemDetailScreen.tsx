import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CATEGORIES, ITEMS } from "../data/masters";
import { getItemDetail, type ItemDetail } from "../lib/dataStore";
import { useSession } from "../lib/useSession";

const CONFIDENCE_LABEL: Record<string, string> = {
  low: "Low（根拠が少なめ）",
  mid: "Mid（質問・自己評価あり）",
  high: "High（エピソードの裏付けあり）",
};

export function ItemDetailScreen() {
  const { categoryId = "", itemId = "" } = useParams();
  const { session } = useSession();
  const userId = session?.user.id;
  const category = CATEGORIES.find((c) => c.id === categoryId);
  const item = ITEMS.find((i) => i.id === itemId);
  const [detail, setDetail] = useState<ItemDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    getItemDetail(userId, categoryId, itemId).then((result) => {
      if (cancelled) return;
      setDetail(result);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, categoryId, itemId]);

  if (!category || !item) return <p>項目が見つかりません。</p>;
  if (loading) return <p>読み込み中...</p>;
  if (!detail) return <p>まだこの項目の診断が完了していません。</p>;

  return (
    <div className="item-detail-screen">
      <h2>
        {category.name}: {item.name}
      </h2>
      <p className="item-definition">{item.definition}</p>
      <p className="confidence-badge">確信度: {CONFIDENCE_LABEL[detail.confidence]}</p>

      <h3>スコア</h3>
      <p>能力: {detail.capability}</p>
      <p>エネルギー: {detail.energy}</p>

      <h3>内訳</h3>
      <ul>
        <li>質問回答: {detail.questionScore}</li>
        <li>エネルギー自己評価: {detail.selfRatingScore}</li>
        {detail.mbtiScore !== null && <li>MBTI参考値: {detail.mbtiScore}</li>}
        {detail.basicNeedsScore !== null && <li>基本的欲求参考値: {detail.basicNeedsScore}</li>}
        {detail.episodes.length > 0 && <li>関連エピソード: {detail.episodes.length}件</li>}
      </ul>

      <h3>根拠エピソード</h3>
      {detail.episodes.length === 0 ? (
        <p>この項目にひもづくエピソードはまだありません。</p>
      ) : (
        <ul className="episode-list">
          {detail.episodes.map((episode) => {
            const tag = episode.tags.find((t) => t.itemId === itemId);
            return (
              <li key={episode.id} className="episode-list-item">
                <p className="episode-date">{episode.date}</p>
                <p className="episode-body">{episode.body}</p>
                {tag && (
                  <p className="episode-tags">
                    能力{tag.capabilityDelta >= 0 ? "+" : ""}
                    {tag.capabilityDelta} / エネルギー{tag.energyDelta >= 0 ? "+" : ""}
                    {tag.energyDelta}
                  </p>
                )}
                <Link to={`/records/${episode.id}/edit`} className="button-link button-link-small">
                  編集
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Link to={`/records/new?categoryId=${categoryId}`} className="button-link">
        ＋この項目のエピソードを追加
      </Link>
    </div>
  );
}
