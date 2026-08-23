import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CATEGORIES, ITEMS } from "../data/masters";
import { getItemScores, getMbtiType, getBasicNeeds } from "../lib/dataStore";
import { useSession } from "../lib/useSession";
import { AbilityRadar } from "../components/AbilityRadar";
import { QuadrantChart } from "../components/QuadrantChart";
import { generateReportText } from "../lib/report";
import type { ItemScore } from "../types";
import type { MbtiType } from "../data/mbti";
import type { BasicNeedScores } from "../data/basicNeeds";

export function DiagnoseResultScreen() {
  const { categoryId = "" } = useParams();
  const { session } = useSession();
  const userId = session?.user.id;
  const category = CATEGORIES.find((c) => c.id === categoryId);
  const [scores, setScores] = useState<ItemScore[]>([]);
  const [mbtiType, setMbtiType] = useState<MbtiType | null>(null);
  const [basicNeeds, setBasicNeeds] = useState<BasicNeedScores | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([getItemScores(userId, categoryId), getMbtiType(userId), getBasicNeeds(userId)]).then(
      ([scoreResult, mbtiResult, needsResult]) => {
        if (cancelled) return;
        setScores(scoreResult);
        setMbtiType(mbtiResult);
        setBasicNeeds(needsResult);
        setLoading(false);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [userId, categoryId]);

  if (!category) return <p>カテゴリーが見つかりません。</p>;
  if (loading) return <p>読み込み中...</p>;
  if (scores.length === 0) return <p>まだ診断が完了していません。</p>;

  const ranked = [...scores].sort((a, b) => b.capability - a.capability);
  const top3 = ranked.slice(0, 3);
  const bottom3 = [...ranked].reverse().slice(0, 3);
  const itemName = (id: string) => ITEMS.find((i) => i.id === id)?.name ?? id;

  return (
    <div className="diagnose-result-screen">
      <h2>{category.name}: 診断結果</h2>
      <p className="evidence-label">
        根拠: 質問{ITEMS.length}問 / エネルギー自己評価あり
        {mbtiType ? ` / MBTI(${mbtiType})参考` : ""}
        {basicNeeds ? " / 基本的欲求診断参考" : ""}
      </p>

      <AbilityRadar scores={scores} />
      <QuadrantChart scores={scores} />

      <h3>結果の解説</h3>
      <p className="characteristics-text">{generateReportText(category.name, scores)}</p>

      <h3>得意 TOP3</h3>
      <ol className="rank-list">
        {top3.map((s) => (
          <li key={s.itemId}>
            <Link to={`/items/${categoryId}/${s.itemId}`} className="button-link rank-link">
              <span>{itemName(s.itemId)}</span>
              <span className="rank-score">能力 {s.capability}</span>
            </Link>
          </li>
        ))}
      </ol>

      <h3>不得意 TOP3</h3>
      <ol className="rank-list">
        {bottom3.map((s) => (
          <li key={s.itemId}>
            <Link to={`/items/${categoryId}/${s.itemId}`} className="button-link rank-link">
              <span>{itemName(s.itemId)}</span>
              <span className="rank-score">能力 {s.capability}</span>
            </Link>
          </li>
        ))}
      </ol>

      <Link to="/" className="button-link button-link-secondary">
        マップへ戻る
      </Link>
    </div>
  );
}
