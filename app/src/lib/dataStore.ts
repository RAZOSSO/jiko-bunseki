import { supabase } from "./supabaseClient";
import { ITEMS } from "../data/masters";
import { getQuestionsByCategory } from "../data/questions";
import { calculateScore, questionScoreFromAnswer } from "./scoring";
import { scoreFromMbtiType, type MbtiType } from "../data/mbti";
import { scoreFromBasicNeeds, type BasicNeedScores } from "../data/basicNeeds";
import type { ItemScore } from "../types";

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

// F-S-01〜F-S-04: 質問回答とエネルギー自己評価から項目ごとのスコアを算出し、self_ratings に確定値として保存する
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

  const mbtiType = await getMbtiType(userId);
  const basicNeeds = await getBasicNeeds(userId);
  const questions = getQuestionsByCategory(categoryId);
  const now = new Date().toISOString();

  const selfRatingRows = ITEMS.map((item) => {
    const mbtiScore = mbtiType ? scoreFromMbtiType(mbtiType, item.id) : undefined;
    const needsScore = basicNeeds ? scoreFromBasicNeeds(basicNeeds, item.id) : undefined;

    const question = questions.find((q) => q.mapsToItemId === item.id);
    const answer = question ? answersByQuestion[question.id] : undefined;
    const capability =
      answer !== undefined
        ? calculateScore({
            question: questionScoreFromAnswer(answer),
            mbti: mbtiScore,
            basicNeeds: needsScore,
          })
        : 0;

    const energyAnswer = ratings[item.id];
    const energy =
      energyAnswer !== undefined
        ? calculateScore({
            selfRating: questionScoreFromAnswer(energyAnswer),
            mbti: mbtiScore,
            basicNeeds: needsScore,
          })
        : 0;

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

export async function getItemScores(userId: string, categoryId: string): Promise<ItemScore[]> {
  const { data, error } = await supabase
    .from("self_ratings")
    .select("item_id, capability, energy")
    .eq("user_id", userId)
    .eq("category_id", categoryId);
  if (error) throw error;
  if (!data || data.length === 0) return [];

  return data.map((row) => ({
    itemId: row.item_id as string,
    capability: row.capability as number,
    energy: row.energy as number,
    confidence: null,
  }));
}
