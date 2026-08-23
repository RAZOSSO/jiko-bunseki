import { useEffect, useState } from "react";
import { useSession } from "../lib/useSession";
import { useLogout } from "../components/Layout";
import { getMbtiType, saveMbtiType } from "../lib/dataStore";
import { MBTI_TYPES, type MbtiType } from "../data/mbti";

export function ProfileScreen() {
  const { session } = useSession();
  const userId = session?.user.id;
  const logout = useLogout();

  const [mbtiType, setMbtiType] = useState<MbtiType | "">("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    getMbtiType(userId).then((result) => {
      if (cancelled) return;
      setMbtiType(result ?? "");
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function handleMbtiChange(value: string) {
    if (!userId) return;
    const nextValue = (value || null) as MbtiType | null;
    setMbtiType(value as MbtiType | "");
    setSaving(true);
    try {
      await saveMbtiType(userId, nextValue);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="profile-screen">
      <h2>自分</h2>
      <p>{session?.user.email}</p>

      <section className="mbti-section">
        <h3>MBTIタイプ（参考情報）</h3>
        <p className="hint">
          設定すると、以降の診断結果の算出に軽く参考として反映されます（既存の診断結果には反映されません）。
        </p>
        {loading ? (
          <p>読み込み中...</p>
        ) : (
          <select
            value={mbtiType}
            disabled={saving}
            onChange={(e) => handleMbtiChange(e.target.value)}
          >
            <option value="">未設定</option>
            {MBTI_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        )}
      </section>

      <button type="button" onClick={() => logout()}>
        ログアウト
      </button>
    </div>
  );
}
