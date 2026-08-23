import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getQuestionsByCategory } from "../data/questions";
import { CATEGORIES } from "../data/masters";
import { getAnswers, saveAnswer } from "../lib/dataStore";
import { useSession } from "../lib/useSession";

const LIKERT_LABELS = ["そう思わない", "ややそう思わない", "どちらでもない", "ややそう思う", "そう思う"] as const;

export function DiagnoseQuestionScreen() {
  const { categoryId = "" } = useParams();
  const navigate = useNavigate();
  const { session } = useSession();
  const userId = session?.user.id;
  const questions = useMemo(() => getQuestionsByCategory(categoryId), [categoryId]);
  const category = CATEGORIES.find((c) => c.id === categoryId);

  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    getAnswers(userId, categoryId).then((existingAnswers) => {
      if (cancelled) return;
      const firstUnanswered = questions.findIndex((q) => existingAnswers[q.id] === undefined);
      setIndex(firstUnanswered === -1 ? 0 : firstUnanswered);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, categoryId, questions]);

  if (!category || questions.length === 0) {
    return <p>カテゴリーが見つかりません。</p>;
  }
  if (!userId || loading) return <p>読み込み中...</p>;

  const question = questions[index];
  const isLast = index === questions.length - 1;

  async function handleAnswer(value: 1 | 2 | 3 | 4 | 5) {
    if (!userId || saving) return;
    setSaving(true);
    setError(null);
    try {
      await saveAnswer(userId, categoryId, question.id, value);
      if (isLast) {
        navigate(`/diagnose/${categoryId}/energy`);
      } else {
        setIndex(index + 1);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました。時間をおいて再度お試しください。");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="diagnose-question-screen">
      <p className="progress">
        {category.name}: {index + 1} / {questions.length} 問
      </p>
      <p className="question-text">{question.text}</p>
      {error && <p role="alert">{error}</p>}
      <div className="likert-options">
        {LIKERT_LABELS.map((label, i) => (
          <button
            key={label}
            type="button"
            disabled={saving}
            onClick={() => handleAnswer((i + 1) as 1 | 2 | 3 | 4 | 5)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="question-controls">
        <button type="button" disabled={index === 0 || saving} onClick={() => setIndex(index - 1)}>
          戻る
        </button>
        <button type="button" onClick={() => navigate("/diagnose")}>
          中断（続きから再開できます）
        </button>
      </div>
    </div>
  );
}
