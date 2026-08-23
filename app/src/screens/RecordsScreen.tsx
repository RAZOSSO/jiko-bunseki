import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CATEGORIES, ITEMS } from "../data/masters";
import { deleteEpisode, listEpisodes, type EpisodeWithTags } from "../lib/dataStore";
import { useSession } from "../lib/useSession";

function itemName(id: string): string {
  return ITEMS.find((i) => i.id === id)?.name ?? id;
}

export function RecordsScreen() {
  const { session } = useSession();
  const userId = session?.user.id;
  const [categoryId, setCategoryId] = useState(CATEGORIES[0].id);
  const [episodes, setEpisodes] = useState<EpisodeWithTags[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    listEpisodes(userId, categoryId).then((result) => {
      if (cancelled) return;
      setEpisodes(result);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, categoryId]);

  async function handleDelete(episodeId: string) {
    if (!window.confirm("この記録を削除しますか？")) return;
    await deleteEpisode(episodeId);
    setEpisodes((prev) => prev.filter((e) => e.id !== episodeId));
  }

  return (
    <div className="records-screen">
      <h2>記録</h2>

      <div className="category-chips">
        {CATEGORIES.map((category) => (
          <button
            key={category.id}
            className={category.id === categoryId ? "chip chip-active" : "chip"}
            onClick={() => setCategoryId(category.id)}
          >
            {category.name}
          </button>
        ))}
      </div>

      <Link to={`/records/new?categoryId=${categoryId}`} className="button-link">
        ＋記録を追加
      </Link>

      {loading ? (
        <p>読み込み中...</p>
      ) : episodes.length === 0 ? (
        <p>このカテゴリーの記録はまだありません。</p>
      ) : (
        <ul className="episode-list">
          {episodes.map((episode) => (
            <li key={episode.id} className="episode-list-item">
              <p className="episode-date">{episode.date}</p>
              <p className="episode-body">{episode.body}</p>
              {episode.tags.length > 0 && (
                <p className="episode-tags">
                  タグ:{" "}
                  {episode.tags
                    .map((t) => `${itemName(t.itemId)}(能力${t.capabilityDelta >= 0 ? "+" : ""}${t.capabilityDelta}/エネルギー${t.energyDelta >= 0 ? "+" : ""}${t.energyDelta})`)
                    .join(", ")}
                </p>
              )}
              <div className="episode-actions">
                <Link to={`/records/${episode.id}/edit`} className="button-link button-link-small">
                  編集
                </Link>
                <button type="button" className="button-danger" onClick={() => handleDelete(episode.id)}>
                  削除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
