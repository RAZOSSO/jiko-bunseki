import { useEffect, useState } from "react";
import { CATEGORIES } from "../data/masters";
import { getItemScores, getMbtiType, getBasicNeeds } from "../lib/dataStore";
import { generateFutureAdvice, generateReportText } from "../lib/report";
import { useSession } from "../lib/useSession";

export function ReportScreen() {
  const { session } = useSession();
  const userId = session?.user.id;
  const [categoryId, setCategoryId] = useState(CATEGORIES[0].id);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const category = CATEGORIES.find((c) => c.id === categoryId)!;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([
      Promise.all(CATEGORIES.map((c) => getItemScores(userId, c.id))),
      getItemScores(userId, categoryId),
      getMbtiType(userId),
      getBasicNeeds(userId),
    ]).then(([allScores, selectedScores, mbtiType, basicNeeds]) => {
      if (cancelled) return;

      const categoryScores = CATEGORIES.map((c, i) => ({ categoryName: c.name, scores: allScores[i] }));
      const futureAdvice = generateFutureAdvice(categoryScores, mbtiType, basicNeeds);
      const categoryReport = generateReportText(category.name, selectedScores);

      setText(`${futureAdvice}\n\n${categoryReport}`);
      setCopied(false);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, categoryId]);

  async function handleCopy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
  }

  return (
    <div className="report-screen">
      <h2>レポート</h2>
      <p className="hint">
        診断結果・MBTI・基本的欲求から、テンプレートに基づいて自動生成される文章です（外部AIには送信されません）。編集してからコピーできます。
      </p>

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

      {loading ? (
        <p>読み込み中...</p>
      ) : (
        <>
          <textarea
            className="report-text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setCopied(false);
            }}
            rows={20}
          />
          <button type="button" onClick={handleCopy}>
            クリップボードへコピー
          </button>
          {copied && <span className="saved-hint">コピーしました</span>}
        </>
      )}
    </div>
  );
}
