import { supabase } from "./supabaseClient";

// F-D-01, F-D-03: 全データをJSONでエクスポートする。シークレット（APIキー等）は含めない。
export async function exportUserDataAsJson(userId: string): Promise<string> {
  const { data: sessions, error: sessionsError } = await supabase
    .from("assessment_sessions")
    .select("*")
    .eq("user_id", userId);
  if (sessionsError) throw sessionsError;

  const sessionIds = (sessions ?? []).map((s) => s.id);
  const { data: answers, error: answersError } =
    sessionIds.length > 0
      ? await supabase.from("answers").select("*").in("session_id", sessionIds)
      : { data: [] as unknown[], error: null };
  if (answersError) throw answersError;

  const { data: selfRatings, error: selfRatingsError } = await supabase
    .from("self_ratings")
    .select("*")
    .eq("user_id", userId);
  if (selfRatingsError) throw selfRatingsError;

  const { data: episodes, error: episodesError } = await supabase
    .from("episodes")
    .select("*")
    .eq("user_id", userId);
  if (episodesError) throw episodesError;

  const episodeIds = (episodes ?? []).map((e) => e.id);
  const { data: episodeTags, error: episodeTagsError } =
    episodeIds.length > 0
      ? await supabase.from("episode_tags").select("*").in("episode_id", episodeIds)
      : { data: [] as unknown[], error: null };
  if (episodeTagsError) throw episodeTagsError;

  const { data: userTraits, error: userTraitsError } = await supabase
    .from("user_traits")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (userTraitsError) throw userTraitsError;

  const payload = {
    exportedAt: new Date().toISOString(),
    assessmentSessions: sessions ?? [],
    answers: answers ?? [],
    selfRatings: selfRatings ?? [],
    episodes: episodes ?? [],
    episodeTags: episodeTags ?? [],
    userTraits: userTraits ?? null,
  };

  return JSON.stringify(payload, null, 2);
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
