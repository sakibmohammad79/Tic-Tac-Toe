import type { Difficulty, GameMode, Scores } from "@/types/game";

/** Board dimensions. Tic Tac Toe is always 3x3, but naming it keeps code clear. */
export const BOARD_SIZE = 3;
export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE;

/** localStorage key for scores / mode / difficulty. Versioned for future changes. */
export const STORAGE_KEY = "tic-tac-toe:v1";

/** How long the AI "thinks" before moving, so its move feels natural. */
export const AI_MOVE_DELAY_MS = 600;

/** Chance (0-1) that the Medium AI plays a random move instead of the smart one. */
export const MEDIUM_RANDOM_MOVE_CHANCE = 0.25;

export const EMPTY_SCORES: Scores = { x: 0, o: 0, draws: 0 };

export const MODE_LABELS: Record<GameMode, string> = {
  pvp: "Player vs Player",
  pvc: "Player vs Computer",
  online: "Play Online",
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

export const DIFFICULTY_DESCRIPTIONS: Record<Difficulty, string> = {
  easy: "Plays random moves. Great for warming up.",
  medium: "Wins and blocks when it can, but makes mistakes.",
  hard: "Perfect Minimax play. It cannot be beaten — draw is the best result.",
};
