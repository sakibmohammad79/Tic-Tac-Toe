/**
 * Shared types for the Tic Tac Toe game.
 * Keeping them in one place means the logic, AI and UI all agree
 * on exactly what a board, a player and a score look like.
 */

/** The two marks that can be placed on the board. */
export type Player = "X" | "O";

/** A single cell: either a player's mark or empty. */
export type CellValue = Player | null;

/**
 * The board is a flat array of 9 cells, indexed left-to-right, top-to-bottom:
 *
 *   0 | 1 | 2
 *   3 | 4 | 5
 *   6 | 7 | 8
 */
export type Board = CellValue[];

/** The game modes in the app: same device, vs AI, and online vs a friend. */
export type GameMode = "pvp" | "pvc" | "online";

/** AI strength for Player vs Computer mode. */
export type Difficulty = "easy" | "medium" | "hard";

/** Lifecycle of a single round. */
export type RoundStatus = "playing" | "won" | "draw";

/** Win/draw tallies for one game mode. */
export interface Scores {
  x: number;
  o: number;
  draws: number;
}

/** Scores are tracked separately for each mode. */
export type ScoresByMode = Record<GameMode, Scores>;

/** Everything we persist in localStorage. */
export interface PersistedState {
  mode: GameMode;
  difficulty: Difficulty;
  scores: ScoresByMode;
}
