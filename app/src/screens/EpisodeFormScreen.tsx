import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CATEGORIES, ITEMS } from "../data/masters";
import {
  createEpisode,
  deleteEpisode,
  getEpisode,
  updateEpisode,
  type EpisodeTagInput,
} from "../lib/dataStore";
import { useSession } from "../lib/useSession";
import type { EpisodeDelta } from "../types";

const DELTA_OPTIONS: { value: EpisodeDelta; label: string }[] = [
  { value: -10, label: "大幅に減少(-10)" },
  { value: -6, label: "中程度に減少(-6)" },
  { value: -3, label: "少し減少(-3)" },
  { value: 0, label: "変化なし(0)" },
  { value: 3, label: "少し増加(+3)" },
  { value: 6, label: "中程度に増加(+6)" },
  { value: 10, label: "大幅に増加(+10)" },
];

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function EpisodeFormScreen() {
  const { episodeId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { session } = useSession();
  const userId = session?.user.id;
  const isEdit = Boolean(episodeId);

  const [categoryId, setCategoryId] = useState(searchParams.get("categoryId") ?? CATEGORIES[0].id);
  const [date, setDate] = useState(today());
  const [body, setBody] = useState("");
  const [taggedItemIds, setTaggedItemIds] = useState<Set<string>>(new Set());
  const [deltas, setDeltas] = useState<Record<string, { capability: EpisodeDelta; energy: EpisodeDelta }>>({});
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEdit || !userId || !episodeId) return;
    let cancelled = false;
    setLoading(true);
    getEpisode(userId, episodeId).then((episode) => {
      if (cancelled || !episode) return;
      setCategoryId(episode.categoryId);
      setDate(episode.date);
      setBody(episode.body);
      setTaggedItemIds(new Set(episode.tags.map((t) => t.itemId)));
      const nextDeltas: Record<string, { capability: EpisodeDelta; energy: EpisodeDelta }> = {};
      for (const tag of episode.tags) {
        nextDeltas[tag.itemId] = { capability: tag.capabilityDelta, energy: tag.energyDelta };
      }
      setDeltas(nextDeltas);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [isEdit, userId, episodeId]);

  function toggleTag(itemId: string) {
    setTaggedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
        setDeltas((prevDeltas) => ({
          ...prevDeltas,
          [itemId]: prevDeltas[itemId] ?? { capability: 0, energy: 0 },
        }));
      }
      return next;
    });
  }

  function setDelta(itemId: string, axis: "capability" | "energy", value: EpisodeDelta) {
    setDeltas((prev) => {
      const current = prev[itemId] ?? { capability: 0, energy: 0 };
      const next = { ...current };
      next[axis] = value;
      return { ...prev, [itemId]: next };
    });
  }

  async function handleSave() {
    if (!userId || saving || !body.trim()) return;
    setSaving(true);
    try {
      const tags: EpisodeTagInput[] = Array.from(taggedItemIds).map((itemId) => ({
        itemId,
        capabilityDelta: deltas[itemId]?.capability ?? 0,
        energyDelta: deltas[itemId]?.energy ?? 0,
      }));

      if (isEdit && episodeId) {
        await updateEpisode(episodeId, date, body, tags);
      } else {
        await createEpisode(userId, categoryId, date, body, tags);
      }
      navigate("/records");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!episodeId || !window.confirm("この記録を削除しますか？")) return;
    await deleteEpisode(episodeId);
    navigate("/records");
  }

  if (loading) return <p>読み込み中...</p>;

  return (
    <div className="episode-form-screen">
      <h2>{isEdit ? "記録を編集" : "記録を追加"}</h2>

      <label htmlFor="episode-category">カテゴリー</label>
      <select
        id="episode-category"
        value={categoryId}
        disabled={isEdit}
        onChange={(e) => setCategoryId(e.target.value)}
      >
        {CATEGORIES.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      <label htmlFor="episode-date">日付</label>
      <input id="episode-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />

      <label htmlFor="episode-body">内容</label>
      <textarea
        id="episode-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={5}
        placeholder="具体的な出来事を書いてください"
      />

      <h3>関連する項目（能力・価値観）</h3>
      <p className="hint">
        関連する項目にチェックを入れ、能力・エネルギーそれぞれの変化を選んでください（F-E-05: 1項目あたりの合計は±20でクリップされます）。
      </p>
      {ITEMS.map((item) => {
        const isTagged = taggedItemIds.has(item.id);
        const delta = deltas[item.id] ?? { capability: 0, energy: 0 };
        return (
          <div key={item.id} className="episode-tag-row">
            <label>
              <input type="checkbox" checked={isTagged} onChange={() => toggleTag(item.id)} />
              {item.name}
            </label>
            {isTagged && (
              <div className="episode-tag-deltas">
                <label>
                  能力
                  <select
                    value={delta.capability}
                    onChange={(e) => setDelta(item.id, "capability", Number(e.target.value) as EpisodeDelta)}
                  >
                    {DELTA_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  エネルギー
                  <select
                    value={delta.energy}
                    onChange={(e) => setDelta(item.id, "energy", Number(e.target.value) as EpisodeDelta)}
                  >
                    {DELTA_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>
        );
      })}

      <div className="episode-form-actions">
        <button type="button" className="button-primary" disabled={saving || !body.trim()} onClick={handleSave}>
          保存
        </button>
        {isEdit && (
          <button type="button" className="button-danger" onClick={handleDelete}>
            削除
          </button>
        )}
        <button type="button" onClick={() => navigate("/records")}>
          キャンセル
        </button>
      </div>
    </div>
  );
}
