import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { getQuestionsByCategory } from "../data/questions";
import { ITEMS } from "../data/masters";
import { calculateScore, questionScoreFromAnswer } from "../lib/scoring";
import type { ItemScore } from "../types";
import type { SessionStatus } from "../lib/dataStore";

// 実データ接続後の画面レンダリング・診断フロー一連の動作確認。
// Supabase 呼び出し（../lib/dataStore）とログインセッション（../lib/useSession）はモックし、
// UI とスコア算出の配線が壊れていないことだけを検証する。

const FAKE_USER_ID = "test-user";

vi.mock("../lib/useSession", () => ({
  useSession: () => ({
    session: { user: { id: FAKE_USER_ID, email: "test@example.com" } },
    loading: false,
  }),
}));

let answersByCategory: Record<string, Record<string, 1 | 2 | 3 | 4 | 5>>;
let scoresByCategory: Record<string, ItemScore[]>;
let statusByCategory: Record<string, SessionStatus>;

vi.mock("../lib/dataStore", () => ({
  getSessionStatuses: async () => ({ ...statusByCategory }),
  getSessionStatus: async (_userId: string, categoryId: string) => statusByCategory[categoryId] ?? "not_started",
  getAnswers: async (_userId: string, categoryId: string) => ({ ...(answersByCategory[categoryId] ?? {}) }),
  saveAnswer: async (_userId: string, categoryId: string, questionId: string, value: 1 | 2 | 3 | 4 | 5) => {
    answersByCategory[categoryId] = { ...(answersByCategory[categoryId] ?? {}), [questionId]: value };
    statusByCategory[categoryId] = "in_progress";
  },
  saveEnergyRatings: async (
    _userId: string,
    categoryId: string,
    ratings: Record<string, 1 | 2 | 3 | 4 | 5>
  ) => {
    const questions = getQuestionsByCategory(categoryId);
    const answers = answersByCategory[categoryId] ?? {};
    scoresByCategory[categoryId] = ITEMS.map((item) => {
      const question = questions.find((q) => q.mapsToItemId === item.id);
      const answer = question ? answers[question.id] : undefined;
      const capability = answer !== undefined ? calculateScore({ question: questionScoreFromAnswer(answer) }) : 0;
      const energyAnswer = ratings[item.id];
      const energy =
        energyAnswer !== undefined ? calculateScore({ selfRating: questionScoreFromAnswer(energyAnswer) }) : 0;
      return { itemId: item.id, capability, energy, confidence: null };
    });
    statusByCategory[categoryId] = "completed";
  },
  getItemScores: async (_userId: string, categoryId: string) => scoresByCategory[categoryId] ?? [],
  getMbtiType: async () => null,
  saveMbtiType: async () => {},
  getBasicNeeds: async () => null,
  saveBasicNeeds: async () => {},
}));

const { MapScreen } = await import("./MapScreen");
const { DiagnoseStartScreen } = await import("./DiagnoseStartScreen");
const { DiagnoseQuestionScreen } = await import("./DiagnoseQuestionScreen");
const { EnergyRatingScreen } = await import("./EnergyRatingScreen");
const { DiagnoseResultScreen } = await import("./DiagnoseResultScreen");

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<MapScreen />} />
        <Route path="/diagnose" element={<DiagnoseStartScreen />} />
        <Route path="/diagnose/:categoryId" element={<DiagnoseQuestionScreen />} />
        <Route path="/diagnose/:categoryId/energy" element={<EnergyRatingScreen />} />
        <Route path="/diagnose/:categoryId/result" element={<DiagnoseResultScreen />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  answersByCategory = {};
  scoresByCategory = {};
  statusByCategory = {};
});

afterEach(() => {
  cleanup();
});

describe("画面のレンダリング", () => {
  it("MapScreen: 未診断カテゴリーでは空状態（診断導線）を表示する", async () => {
    renderAt("/");
    expect(await screen.findByText("このカテゴリーはまだ診断していません。")).toBeTruthy();
    expect(screen.getByText("診断をはじめる")).toBeTruthy();
  });

  it("DiagnoseStartScreen: 4カテゴリーが未実施として表示される", async () => {
    renderAt("/diagnose");
    expect((await screen.findAllByText(/未実施/)).length).toBe(4);
  });

  it("DiagnoseQuestionScreen: 1問目が表示される", async () => {
    renderAt("/diagnose/work");
    const questions = getQuestionsByCategory("work");
    expect(await screen.findByText(questions[0].text)).toBeTruthy();
    expect(
      screen.getByText((_, el) => el?.textContent === `仕事: 1 / ${questions.length} 問`)
    ).toBeTruthy();
  });
});

describe("診断フロー一連の動作", () => {
  it("全問回答→エネルギー評価→結果表示までcrashせず遷移し、スコアが表示される", async () => {
    renderAt("/diagnose/work");

    const questions = getQuestionsByCategory("work");
    await screen.findByText(questions[0].text);

    for (let i = 0; i < questions.length; i++) {
      fireEvent.click(screen.getAllByText("そう思う")[0]);
      if (i < questions.length - 1) {
        await screen.findByText((_, el) => el?.textContent === `仕事: ${i + 2} / ${questions.length} 問`);
      } else {
        await screen.findByText((_, el) => el?.textContent === "仕事: エネルギー自己評価");
      }
    }

    for (const item of ITEMS) {
      const row = screen.getByText(item.name).closest(".energy-rating-row");
      expect(row).toBeTruthy();
      const button = row!.querySelectorAll("button")[4]; // 「充電される」
      fireEvent.click(button);
    }

    fireEvent.click(screen.getByText("診断を完了する"));

    // 結果画面に遷移し、スコアが表示されているはず
    expect(await screen.findByText((_, el) => el?.textContent === "仕事: 診断結果")).toBeTruthy();
    expect(screen.getByText("得意 TOP3")).toBeTruthy();
  });
});
