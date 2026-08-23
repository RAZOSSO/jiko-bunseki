export type ItemType = "ability" | "value";

export interface AbilityValueItem {
  id: string; // A-01..A-08, V-01..V-06
  type: ItemType;
  name: string;
  definition: string;
}

export interface Category {
  id: string;
  name: string;
  sortOrder: number;
  isSystem: boolean;
}

export interface Question {
  id: string;
  categoryId: string;
  text: string;
  mapsToItemId: string;
  polarity: 1 | -1; // 逆転項目対応。-1は「そう思う」が低得点（バイアス低減・精度向上のため各項目2問構成）
}

export type SessionStatus = "in_progress" | "completed";

export interface AssessmentSession {
  id: string;
  userId: string;
  categoryId: string;
  startedAt: string;
  completedAt: string | null;
  status: SessionStatus;
}

export interface Answer {
  id: string;
  sessionId: string;
  questionId: string;
  value: 1 | 2 | 3 | 4 | 5;
}

export interface SelfRating {
  id: string;
  userId: string;
  categoryId: string;
  itemId: string;
  capability: number; // 0-100
  energy: number; // 0-100
  updatedAt: string;
}

export interface Episode {
  id: string;
  userId: string;
  categoryId: string;
  date: string;
  body: string;
  createdAt: string;
}

export type EpisodeDelta = -10 | -6 | -3 | 0 | 3 | 6 | 10;

export interface EpisodeTag {
  episodeId: string;
  itemId: string;
  capabilityDelta: EpisodeDelta;
  energyDelta: EpisodeDelta;
}

export type Confidence = "low" | "mid" | "high";

export interface ItemScore {
  itemId: string;
  capability: number;
  energy: number;
  confidence: Confidence | null; // フェーズ1は null（正式判定なし）。F-V-09の根拠ラベルで代替
}
