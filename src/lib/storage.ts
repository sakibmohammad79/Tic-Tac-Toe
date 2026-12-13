import type { Difficulty, GameMode, PersistedState, Scores } from "@/types/game";
import { EMPTY_SCORES, STORAGE_KEY } from "@/lib/constants";

/**
 * Safe localStorage persistence.
 *
 * - Client-only: every function no-ops during server rendering.
 * - Corrupt-data safe: anything unexpected in storage falls back to defaults
 *   field-by-field instead of crashing the app.
 */

export const DEFAULT_PERSISTED_STATE: PersistedState = {
  mode: "pvc",
  difficulty: "medium",
  scores: {
    pvp: { ...EMPTY_SCORES },
    pvc: { ...EMPTY_SCORES },
    online: { ...EMPTY_SCORES },
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseScores(value: unknown): Scores {
  if (!isRecord(value)) return { ...EMPTY_SCORES };
  const toCount = (input: unknown): number =>
    typeof input === "number" && Number.isFinite(input) && input >= 0
      ? Math.floor(input)
      : 0;
  return { x: toCount(value.x), o: toCount(value.o), draws: toCount(value.draws) };
}

function parseMode(value: unknown): GameMode {
  return value === "pvp" || value === "pvc" || value === "online"
    ? value
    : DEFAULT_PERSISTED_STATE.mode;
}

function parseDifficulty(value: unknown): Difficulty {
  return value === "easy" || value === "medium" || value === "hard"
    ? value
    : DEFAULT_PERSISTED_STATE.difficulty;
}

/** Reads and validates saved state. Returns defaults when missing/corrupt. */
export function loadPersistedState(): PersistedState {
  if (typeof window === "undefined") return DEFAULT_PERSISTED_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED_STATE;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return DEFAULT_PERSISTED_STATE;
    const scores = isRecord(parsed.scores) ? parsed.scores : {};
    return {
      mode: parseMode(parsed.mode),
      difficulty: parseDifficulty(parsed.difficulty),
      scores: {
        pvp: parseScores(scores.pvp),
        pvc: parseScores(scores.pvc),
        // Older saves have no online scores yet — parseScores defaults to 0s.
        online: parseScores(scores.online),
      },
    };
  } catch {
    return DEFAULT_PERSISTED_STATE;
  }
}

/** Writes state; silently ignores quota/private-mode errors. */
export function savePersistedState(state: PersistedState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable (private mode, quota) — the game still works.
  }
}
