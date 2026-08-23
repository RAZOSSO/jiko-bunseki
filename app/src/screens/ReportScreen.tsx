import { useEffect, useState } from "react";
import { CATEGORIES } from "../data/masters";
import { getItemScores } from "../lib/dataStore";
import { generateReportText } from "../lib/report";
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
    getItemScores(userId, categoryId).then((scores) => {
      if (cancelled) return;
      setText(generateReportText(category.name, scores));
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
        テンプレートに基づいて自動生成される文章です（外部AIには送信されません）。編集してからコピーできます。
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
            rows={16}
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
