import type { Board, Player } from "../types/game";

/**
 * Pure Tic Tac Toe rules — no React, no state, no side effects.
 * Every function takes a board and returns a value, which makes the
 * rules trivial to test (see scripts/verify-ai.ts).
 *
 * Board indexes:
 *   0 | 1 | 2
 *   3 | 4 | 5
 *   6 | 7 | 8
 */

/** All eight winning combinations: 3 rows, 3 columns, 2 diagonals. */
export const WINNING_COMBINATIONS: ReadonlyArray<readonly [number, number, number]> = [
  [0, 1, 2], // top row
  [3, 4, 5], // middle row
  [6, 7, 8], // bottom row
  [0, 3, 6], // left column
  [1, 4, 7], // middle column
  [2, 5, 8], // right column
  [0, 4, 8], // diagonal ↘
  [2, 4, 6], // diagonal ↙
];

/** A fresh, empty board. */
export function resetBoard(): Board {
  return Array.from({ length: 9 }, () => null);
}

/**
 * Returns the winning line (three cell indexes) if either player has
 * completed one, otherwise null.
 */
export function getWinningCombination(
  board: Board,
): readonly [number, number, number] | null {
  for (const line of WINNING_COMBINATIONS) {
    const [a, b, c] = line;
    if (board[a] !== null && board[a] === board[b] && board[a] === board[c]) {
      return line;
    }
  }
  return null;
}

/** Returns "X" or "O" if that player has won, otherwise null. */
export function checkWinner(board: Board): Player | null {
  const line = getWinningCombination(board);
  return line ? board[line[0]] : null;
}

/** True when every cell is filled and nobody has won. */
export function checkDraw(board: Board): boolean {
  return checkWinner(board) === null && board.every((cell) => cell !== null);
}

/** True when the round is over (someone won, or the board is full). */
export function isGameOver(board: Board): boolean {
  return checkWinner(board) !== null || board.every((cell) => cell !== null);
}

/**
 * A move is valid when the index is on the board, the cell is empty,
 * and the round has not already finished.
 */
export function isValidMove(board: Board, index: number): boolean {
  return (
    Number.isInteger(index) &&
    index >= 0 &&
    index < board.length &&
    board[index] === null &&
    !isGameOver(board)
  );
}

/**
 * Returns a NEW board with `player` placed at `index`.
 * The original board is never mutated. Invalid moves return the board unchanged,
 * so callers can use this safely even with rapid/duplicate clicks.
 */
export function makeMove(board: Board, index: number, player: Player): Board {
  if (!isValidMove(board, index)) return board;
  const next = [...board];
  next[index] = player;
  return next;
}

/** The other player. */
export function switchPlayer(player: Player): Player {
  return player === "X" ? "O" : "X";
}
