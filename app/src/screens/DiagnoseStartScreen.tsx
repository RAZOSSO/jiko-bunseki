import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CATEGORIES } from "../data/masters";
import { getSessionStatuses, type SessionStatus } from "../lib/dataStore";
import { useSession } from "../lib/useSession";

const STATUS_LABEL: Record<SessionStatus, string> = {
  not_started: "未実施",
  in_progress: "途中",
  completed: "完了",
};

export function DiagnoseStartScreen() {
  const { session } = useSession();
  const userId = session?.user.id;
  const [statuses, setStatuses] = useState<Record<string, SessionStatus>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    getSessionStatuses(userId).then((result) => {
      if (cancelled) return;
      setStatuses(result);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (loading) return <p>読み込み中...</p>;

  return (
    <div className="diagnose-start-screen">
      <h2>診断するカテゴリーを選ぶ</h2>
      <ul>
        {CATEGORIES.map((category) => {
          const status = statuses[category.id] ?? "not_started";
          return (
            <li key={category.id}>
              <Link to={`/diagnose/${category.id}`}>
                {category.name}（{STATUS_LABEL[status]}）
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
