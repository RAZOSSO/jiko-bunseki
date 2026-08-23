import { useEffect, useState } from "react";
import { useSession } from "../lib/useSession";
import { useLogout } from "../components/Layout";
import { getMbtiType, saveMbtiType, getBasicNeeds, saveBasicNeeds } from "../lib/dataStore";
import { exportUserDataAsJson, downloadTextFile } from "../lib/backup";
import { MBTI_TYPES, describeMbtiCharacteristics, type MbtiType } from "../data/mbti";
import {
  BASIC_NEED_KEYS,
  BASIC_NEED_LABELS,
  describeBasicNeedsCharacteristics,
  type BasicNeedScores,
} from "../data/basicNeeds";
import { ITEMS } from "../data/masters";

const EMPTY_NEEDS: BasicNeedScores = { survival: 0, love: 0, power: 0, freedom: 0, fun: 0 };

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ProfileScreen() {
  const { session } = useSession();
  const userId = session?.user.id;
  const logout = useLogout();

  const [mbtiType, setMbtiType] = useState<MbtiType | "">("");
  const [needs, setNeeds] = useState<BasicNeedScores>(EMPTY_NEEDS);
  const [loading, setLoading] = useState(true);
  const [savingMbti, setSavingMbti] = useState(false);
  const [savingNeeds, setSavingNeeds] = useState(false);
  const [needsSaved, setNeedsSaved] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([getMbtiType(userId), getBasicNeeds(userId)]).then(([mbtiResult, needsResult]) => {
      if (cancelled) return;
      setMbtiType(mbtiResult ?? "");
      setNeeds(needsResult ?? EMPTY_NEEDS);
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
    setSavingMbti(true);
    try {
      await saveMbtiType(userId, nextValue);
    } finally {
      setSavingMbti(false);
    }
  }

  async function handleSaveNeeds() {
    if (!userId) return;
    setSavingNeeds(true);
    setNeedsSaved(false);
    try {
      await saveBasicNeeds(userId, needs);
      setNeedsSaved(true);
    } finally {
      setSavingNeeds(false);
    }
  }

  async function handleExport() {
    if (!userId || exporting) return;
    setExporting(true);
    try {
      const json = await exportUserDataAsJson(userId);
      downloadTextFile(`jiko-bunseki-backup-${today()}.json`, json);
    } finally {
      setExporting(false);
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
            disabled={savingMbti}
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
        {!loading && mbtiType && (
          <p className="characteristics-text">{describeMbtiCharacteristics(mbtiType, ITEMS)}</p>
        )}
      </section>

      <section className="basic-needs-section">
        <h3>基本的欲求診断（参考情報）</h3>
        <p className="hint">
          生存・愛/所属・力・自由・楽しみの5項目を0〜5で入力すると、以降の診断結果の算出に軽く参考として反映されます（既存の診断結果には反映されません）。
        </p>
        {loading ? (
          <p>読み込み中...</p>
        ) : (
          <>
            {BASIC_NEED_KEYS.map((key) => (
              <div key={key} className="basic-needs-row">
                <label htmlFor={`need-${key}`}>{BASIC_NEED_LABELS[key]}</label>
                <input
                  id={`need-${key}`}
                  type="number"
                  min={0}
                  max={5}
                  value={needs[key]}
                  onChange={(e) => {
                    const value = Math.max(0, Math.min(5, Number(e.target.value)));
                    setNeeds((prev) => ({ ...prev, [key]: value }));
                    setNeedsSaved(false);
                  }}
                />
              </div>
            ))}
            <button type="button" disabled={savingNeeds} onClick={handleSaveNeeds}>
              保存
            </button>
            {needsSaved && <span className="saved-hint">保存しました</span>}
            {Object.values(needs).some((v) => v > 0) && (
              <p className="characteristics-text">{describeBasicNeedsCharacteristics(needs)}</p>
            )}
          </>
        )}
      </section>

      <section className="export-section">
        <h3>データのエクスポート</h3>
        <p className="hint">診断結果・記録・設定をJSONファイルとしてダウンロードします（F-D-01）。</p>
        <button type="button" disabled={exporting} onClick={handleExport}>
          JSONエクスポート
        </button>
      </section>

      <button type="button" onClick={() => logout()}>
        ログアウト
      </button>
    </div>
  );
}
