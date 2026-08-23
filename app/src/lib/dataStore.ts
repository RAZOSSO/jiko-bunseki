import { supabase } from "./supabaseClient";
import { ITEMS } from "../data/masters";
import { getQuestionsByCategory } from "../data/questions";
import { calculateScore, episodeScoreFromDeltaSum, questionScoreFromAnswer } from "./scoring";
import { scoreFromMbtiType, type MbtiType } from "../data/mbti";
import { scoreFromBasicNeeds, type BasicNeedScores } from "../data/basicNeeds";
import type { Confidence, Episode, EpisodeDelta, EpisodeTag, ItemScore } from "../types";

// Supabase を実データストアとして使う本番用の永続化層。
// localStore.ts（localStorage 版）の置き換え。

type LikertValue = 1 | 2 | 3 | 4 | 5;
type CategoryAnswers = Record<string, LikertValue>; // questionId -> value
export type SessionStatus = "not_started" | "in_progress" | "completed";

interface SessionRow {
  id: string;
  status: "in_progress" | "completed";
}

async function findLatestSession(userId: string, categoryId: string): Promise<SessionRow | null> {
  const { data, error } = await supabase
    .from("assessment_sessions")
    .select("id, status")
    .eq("user_id", userId)
    .eq("category_id", categoryId)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data as SessionRow | null;
}

async function ensureInProgressSession(userId: string, categoryId: string): Promise<string> {
  const existing = await findLatestSession(userId, categoryId);
  if (existing && existing.status === "in_progress") return existing.id;

  const { data, error } = await supabase
    .from("assessment_sessions")
    .insert({ user_id: userId, category_id: categoryId, status: "in_progress" })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function getSessionStatus(userId: string, categoryId: string): Promise<SessionStatus> {
  const session = await findLatestSession(userId, categoryId);
  return session?.status ?? "not_started";
}

// DiagnoseStartScreen が4カテゴリー分まとめて必要とするため、1クエリで全カテゴリーの最新状態を返す
export async function getSessionStatuses(userId: string): Promise<Record<string, SessionStatus>> {
  const { data, error } = await supabase
    .from("assessment_sessions")
    .select("category_id, status, started_at")
    .eq("user_id", userId)
    .order("started_at", { ascending: false });
  if (error) throw error;

  const result: Record<string, SessionStatus> = {};
  for (const row of data ?? []) {
    if (!(row.category_id in result)) {
      result[row.category_id] = row.status as SessionStatus;
    }
  }
  return result;
}

// F-Q-05: 進行中セッションがあれば回答を復元する。完了済みなら新規診断として扱う
export async function getAnswers(userId: string, categoryId: string): Promise<CategoryAnswers> {
  const session = await findLatestSession(userId, categoryId);
  if (!session || session.status !== "in_progress") return {};

  const { data, error } = await supabase
    .from("answers")
    .select("question_id, value")
    .eq("session_id", session.id);
  if (error) throw error;

  const answers: CategoryAnswers = {};
  for (const row of data ?? []) {
    answers[row.question_id] = row.value as LikertValue;
  }
  return answers;
}

export async function saveAnswer(
  userId: string,
  categoryId: string,
  questionId: string,
  value: LikertValue
): Promise<void> {
  const sessionId = await ensureInProgressSession(userId, categoryId);

  const { data: existing, error: selectError } = await supabase
    .from("answers")
    .select("id")
    .eq("session_id", sessionId)
    .eq("question_id", questionId)
    .maybeSingle();
  if (selectError) throw selectError;

  if (existing) {
    const { error } = await supabase.from("answers").update({ value }).eq("id", existing.id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("answers")
      .insert({ session_id: sessionId, question_id: questionId, value });
    if (error) throw error;
  }
}

// F-S-01〜F-S-04: 質問回答とエネルギー自己評価を self_ratings に「生の値」として保存する。
// MBTI・基本的欲求・エピソードは変動しうる（後からエピソードが増えるなど）ため、ここでは
// blend せず、表示時（getItemScores/getItemDetail）に都度ブレンドする。
export async function saveEnergyRatings(
  userId: string,
  categoryId: string,
  ratings: Record<string, LikertValue>
): Promise<void> {
  const session = await findLatestSession(userId, categoryId);
  if (!session) {
    throw new Error("診断セッションが見つかりません。質問から回答し直してください。");
  }

  const { data: answerRows, error: answersError } = await supabase
    .from("answers")
    .select("question_id, value")
    .eq("session_id", session.id);
  if (answersError) throw answersError;

  const answersByQuestion: CategoryAnswers = {};
  for (const row of answerRows ?? []) {
    answersByQuestion[row.question_id] = row.value as LikertValue;
  }

  const questions = getQuestionsByCategory(categoryId);
  const now = new Date().toISOString();

  const selfRatingRows = ITEMS.map((item) => {
    // 精度向上のため各項目は2問（順項目＋逆転項目）構成。回答済みの分を平均する
    const itemScores = questions
      .filter((q) => q.mapsToItemId === item.id)
      .map((q) => ({ answer: answersByQuestion[q.id], polarity: q.polarity }))
      .filter((x): x is { answer: LikertValue; polarity: 1 | -1 } => x.answer !== undefined)
      .map((x) => questionScoreFromAnswer(x.answer, x.polarity));
    const capability =
      itemScores.length > 0 ? Math.round(itemScores.reduce((a, b) => a + b, 0) / itemScores.length) : 0;

    const energyAnswer = ratings[item.id];
    const energy = energyAnswer !== undefined ? questionScoreFromAnswer(energyAnswer) : 0;

    return {
      user_id: userId,
      category_id: categoryId,
      item_id: item.id,
      capability,
      energy,
      updated_at: now,
    };
  });

  const { error: upsertError } = await supabase
    .from("self_ratings")
    .upsert(selfRatingRows, { onConflict: "user_id,category_id,item_id" });
  if (upsertError) throw upsertError;

  const { error: completeError } = await supabase
    .from("assessment_sessions")
    .update({ status: "completed", completed_at: now })
    .eq("id", session.id);
  if (completeError) throw completeError;

  // F-V-08, F-Q-08: 再診断のたびに、その時点のブレンド済みスコアをスナップショットとして残す
  const currentScores = await getItemScores(userId, categoryId);
  if (currentScores.length > 0) {
    const { error: snapshotError } = await supabase.from("score_snapshots").insert(
      currentScores.map((s) => ({
        user_id: userId,
        category_id: categoryId,
        item_id: s.itemId,
        capability: s.capability,
        energy: s.energy,
        confidence: s.confidence,
        calculated_at: now,
      }))
    );
    if (snapshotError) throw snapshotError;
  }
}

// MBTI等の外部診断結果は「参考情報」としてユーザー単位（カテゴリー横断）で1件保持する
export async function getMbtiType(userId: string): Promise<MbtiType | null> {
  const { data, error } = await supabase
    .from("user_traits")
    .select("mbti_type")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return (data?.mbti_type as MbtiType | null) ?? null;
}

export async function saveMbtiType(userId: string, mbtiType: MbtiType | null): Promise<void> {
  const { error } = await supabase
    .from("user_traits")
    .upsert(
      { user_id: userId, mbti_type: mbtiType, updated_at: new Date().toISOString() },
      { onConflict: "user_id" }
    );
  if (error) throw error;
}

// 基本的欲求診断（グラッサーの選択理論）も同様に「参考情報」としてユーザー単位で1件保持する
export async function getBasicNeeds(userId: string): Promise<BasicNeedScores | null> {
  const { data, error } = await supabase
    .from("user_traits")
    .select("basic_needs")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return (data?.basic_needs as BasicNeedScores | null) ?? null;
}

export async function saveBasicNeeds(userId: string, needs: BasicNeedScores | null): Promise<void> {
  const { error } = await supabase
    .from("user_traits")
    .upsert(
      { user_id: userId, basic_needs: needs, updated_at: new Date().toISOString() },
      { onConflict: "user_id" }
    );
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// エピソード（F-E-01〜F-E-05, フェーズ2）
// ---------------------------------------------------------------------------

export interface EpisodeWithTags extends Episode {
  tags: EpisodeTag[];
}

export interface EpisodeTagInput {
  itemId: string;
  capabilityDelta: EpisodeDelta;
  energyDelta: EpisodeDelta;
}

function toEpisode(row: {
  id: string;
  category_id: string;
  date: string;
  body: string;
  created_at: string;
}): Episode {
  return {
    id: row.id,
    userId: "", // 呼び出し元は自分のデータしか取得しないため未使用
    categoryId: row.category_id,
    date: row.date,
    body: row.body,
    createdAt: row.created_at,
  };
}

function toEpisodeTag(row: {
  episode_id: string;
  item_id: string;
  capability_delta: number;
  energy_delta: number;
}): EpisodeTag {
  return {
    episodeId: row.episode_id,
    itemId: row.item_id,
    capabilityDelta: row.capability_delta as EpisodeDelta,
    energyDelta: row.energy_delta as EpisodeDelta,
  };
}

export async function listEpisodes(userId: string, categoryId: string): Promise<EpisodeWithTags[]> {
  const { data: episodeRows, error } = await supabase
    .from("episodes")
    .select("id, category_id, date, body, created_at")
    .eq("user_id", userId)
    .eq("category_id", categoryId)
    .order("date", { ascending: false });
  if (error) throw error;
  if (!episodeRows || episodeRows.length === 0) return [];

  const episodeIds = episodeRows.map((e) => e.id);
  const { data: tagRows, error: tagsError } = await supabase
    .from("episode_tags")
    .select("episode_id, item_id, capability_delta, energy_delta")
    .in("episode_id", episodeIds);
  if (tagsError) throw tagsError;

  return episodeRows.map((row) => ({
    ...toEpisode(row),
    tags: (tagRows ?? []).filter((t) => t.episode_id === row.id).map(toEpisodeTag),
  }));
}

export async function getEpisode(userId: string, episodeId: string): Promise<EpisodeWithTags | null> {
  const { data: episodeRow, error } = await supabase
    .from("episodes")
    .select("id, category_id, date, body, created_at")
    .eq("user_id", userId)
    .eq("id", episodeId)
    .maybeSingle();
  if (error) throw error;
  if (!episodeRow) return null;

  const { data: tagRows, error: tagsError } = await supabase
    .from("episode_tags")
    .select("episode_id, item_id, capability_delta, energy_delta")
    .eq("episode_id", episodeId);
  if (tagsError) throw tagsError;

  return { ...toEpisode(episodeRow), tags: (tagRows ?? []).map(toEpisodeTag) };
}

async function replaceEpisodeTags(episodeId: string, tags: EpisodeTagInput[]): Promise<void> {
  const { error: deleteError } = await supabase.from("episode_tags").delete().eq("episode_id", episodeId);
  if (deleteError) throw deleteError;
  if (tags.length === 0) return;

  const { error: insertError } = await supabase.from("episode_tags").insert(
    tags.map((t) => ({
      episode_id: episodeId,
      item_id: t.itemId,
      capability_delta: t.capabilityDelta,
      energy_delta: t.energyDelta,
    }))
  );
  if (insertError) throw insertError;
}

// F-E-01, F-E-02
export async function createEpisode(
  userId: string,
  categoryId: string,
  date: string,
  body: string,
  tags: EpisodeTagInput[]
): Promise<string> {
  const { data, error } = await supabase
    .from("episodes")
    .insert({ user_id: userId, category_id: categoryId, date, body })
    .select("id")
    .single();
  if (error) throw error;

  const episodeId = data.id as string;
  await replaceEpisodeTags(episodeId, tags);
  return episodeId;
}

// F-E-03
export async function updateEpisode(
  episodeId: string,
  date: string,
  body: string,
  tags: EpisodeTagInput[]
): Promise<void> {
  const { error } = await supabase.from("episodes").update({ date, body }).eq("id", episodeId);
  if (error) throw error;
  await replaceEpisodeTags(episodeId, tags);
}

// F-E-03（episode_tags は on delete cascade で連動削除）
export async function deleteEpisode(episodeId: string): Promise<void> {
  const { error } = await supabase.from("episodes").delete().eq("id", episodeId);
  if (error) throw error;
}

interface EpisodeDeltaBucket {
  capabilitySum: number;
  energySum: number;
  count: number;
}

// F-E-05: 項目ごとにエピソード由来のdelta合計を集計する（±20クリップは episodeScoreFromDeltaSum 側で行う）
async function getEpisodeDeltaBuckets(
  userId: string,
  categoryId: string
): Promise<Record<string, EpisodeDeltaBucket>> {
  const { data: episodeRows, error } = await supabase
    .from("episodes")
    .select("id")
    .eq("user_id", userId)
    .eq("category_id", categoryId);
  if (error) throw error;

  const episodeIds = (episodeRows ?? []).map((e) => e.id);
  if (episodeIds.length === 0) return {};

  const { data: tagRows, error: tagsError } = await supabase
    .from("episode_tags")
    .select("item_id, capability_delta, energy_delta")
    .in("episode_id", episodeIds);
  if (tagsError) throw tagsError;

  const buckets: Record<string, EpisodeDeltaBucket> = {};
  for (const row of tagRows ?? []) {
    const bucket = buckets[row.item_id] ?? { capabilitySum: 0, energySum: 0, count: 0 };
    bucket.capabilitySum += row.capability_delta;
    bucket.energySum += row.energy_delta;
    bucket.count += 1;
    buckets[row.item_id] = bucket;
  }
  return buckets;
}

// F-S-06: 質問・自己評価は self_ratings が存在する時点で両方揃っているため、
// エピソード件数の有無だけが区別要因になる
function confidenceFromEpisodeCount(episodeCount: number): Confidence {
  return episodeCount > 0 ? "high" : "mid";
}

export async function getItemScores(userId: string, categoryId: string): Promise<ItemScore[]> {
  const { data, error } = await supabase
    .from("self_ratings")
    .select("item_id, capability, energy")
    .eq("user_id", userId)
    .eq("category_id", categoryId);
  if (error) throw error;
  if (!data || data.length === 0) return [];

  const [mbtiType, basicNeeds, episodeBuckets] = await Promise.all([
    getMbtiType(userId),
    getBasicNeeds(userId),
    getEpisodeDeltaBuckets(userId, categoryId),
  ]);

  return data.map((row) => {
    const itemId = row.item_id as string;
    const mbtiScore = mbtiType ? scoreFromMbtiType(mbtiType, itemId) : undefined;
    const needsScore = basicNeeds ? scoreFromBasicNeeds(basicNeeds, itemId) : undefined;
    const bucket = episodeBuckets[itemId];
    const episodeCapScore = bucket ? episodeScoreFromDeltaSum(bucket.capabilitySum) : undefined;
    const episodeEnergyScore = bucket ? episodeScoreFromDeltaSum(bucket.energySum) : undefined;

    const capability = calculateScore({
      question: row.capability as number,
      episode: episodeCapScore,
      mbti: mbtiScore,
      basicNeeds: needsScore,
    });
    const energy = calculateScore({
      selfRating: row.energy as number,
      episode: episodeEnergyScore,
      mbti: mbtiScore,
      basicNeeds: needsScore,
    });

    return { itemId, capability, energy, confidence: confidenceFromEpisodeCount(bucket?.count ?? 0) };
  });
}

export interface ItemDetail {
  itemId: string;
  capability: number;
  energy: number;
  confidence: Confidence;
  questionScore: number;
  selfRatingScore: number;
  mbtiScore: number | null;
  basicNeedsScore: number | null;
  episodes: EpisodeWithTags[];
}

// F-V-07: 内訳（自己評価／質問／エピソード）と根拠一覧
export async function getItemDetail(
  userId: string,
  categoryId: string,
  itemId: string
): Promise<ItemDetail | null> {
  const { data: ratingRow, error } = await supabase
    .from("self_ratings")
    .select("capability, energy")
    .eq("user_id", userId)
    .eq("category_id", categoryId)
    .eq("item_id", itemId)
    .maybeSingle();
  if (error) throw error;
  if (!ratingRow) return null;

  const [mbtiType, basicNeeds, allEpisodes] = await Promise.all([
    getMbtiType(userId),
    getBasicNeeds(userId),
    listEpisodes(userId, categoryId),
  ]);

  const mbtiScore = mbtiType ? scoreFromMbtiType(mbtiType, itemId) : null;
  const needsScore = basicNeeds ? (scoreFromBasicNeeds(basicNeeds, itemId) ?? null) : null;
  const relatedEpisodes = allEpisodes.filter((e) => e.tags.some((t) => t.itemId === itemId));

  let capabilitySum = 0;
  let energySum = 0;
  for (const episode of relatedEpisodes) {
    const tag = episode.tags.find((t) => t.itemId === itemId)!;
    capabilitySum += tag.capabilityDelta;
    energySum += tag.energyDelta;
  }
  const episodeCapScore = relatedEpisodes.length > 0 ? episodeScoreFromDeltaSum(capabilitySum) : undefined;
  const episodeEnergyScore = relatedEpisodes.length > 0 ? episodeScoreFromDeltaSum(energySum) : undefined;

  const capability = calculateScore({
    question: ratingRow.capability as number,
    episode: episodeCapScore,
    mbti: mbtiScore ?? undefined,
    basicNeeds: needsScore ?? undefined,
  });
  const energy = calculateScore({
    selfRating: ratingRow.energy as number,
    episode: episodeEnergyScore,
    mbti: mbtiScore ?? undefined,
    basicNeeds: needsScore ?? undefined,
  });

  return {
    itemId,
    capability,
    energy,
    confidence: confidenceFromEpisodeCount(relatedEpisodes.length),
    questionScore: ratingRow.capability as number,
    selfRatingScore: ratingRow.energy as number,
    mbtiScore,
    basicNeedsScore: needsScore,
    episodes: relatedEpisodes,
  };
}

// ---------------------------------------------------------------------------
// 推移（F-V-08, フェーズ3）
// ---------------------------------------------------------------------------

export interface ScoreSnapshotPoint {
  itemId: string;
  capability: number;
  energy: number;
  confidence: Confidence | null;
  calculatedAt: string;
}

export async function listScoreSnapshots(userId: string, categoryId: string): Promise<ScoreSnapshotPoint[]> {
  const { data, error } = await supabase
    .from("score_snapshots")
    .select("item_id, capability, energy, confidence, calculated_at")
    .eq("user_id", userId)
    .eq("category_id", categoryId)
    .order("calculated_at", { ascending: true });
  if (error) throw error;

  return (data ?? []).map((row) => ({
    itemId: row.item_id as string,
    capability: row.capability as number,
    energy: row.energy as number,
    confidence: row.confidence as Confidence | null,
    calculatedAt: row.calculated_at as string,
  }));
}
