import type { Board, Difficulty, Player } from "../types/game";
import { checkWinner, isGameOver, makeMove } from "./game-logic";
import { MEDIUM_RANDOM_MOVE_CHANCE } from "./constants";

/**
 * The computer opponent. Pure functions only — the UI decides *when*
 * the AI moves, this module decides *where*.
 *
 * Convention: the human always plays X and moves first; the AI plays O.
 */
export const HUMAN_PLAYER: Player = "X";
export const AI_PLAYER: Player = "O";

/** Indexes of every empty cell. Empty array when the board is full. */
export function getAvailableMoves(board: Board): number[] {
  const moves: number[] = [];
  board.forEach((cell, index) => {
    if (cell === null) moves.push(index);
  });
  return moves;
}

/** A uniformly random empty cell, or -1 when no move exists. */
export function getRandomMove(board: Board): number {
  const moves = getAvailableMoves(board);
  if (moves.length === 0) return -1;
  return moves[Math.floor(Math.random() * moves.length)];
}

/**
 * Static board evaluation from the AI's point of view:
 *  +10  AI (O) has won
 *  -10  Human (X) has won
 *    0  Draw, or the game is still in progress
 */
export function evaluateBoard(board: Board): number {
  const winner = checkWinner(board);
  if (winner === AI_PLAYER) return 10;
  if (winner === HUMAN_PLAYER) return -10;
  return 0;
}

/**
 * Classic Minimax over the full game tree.
 *
 * Depth-based scoring makes the AI prefer the fastest win and, when a
 * loss is unavoidable, delay it as long as possible:
 *  AI win    ->  10 - depth   (winning sooner scores higher)
 *  Human win ->  depth - 10   (losing later scores higher)
 *  Draw      ->  0
 *
 * @param isMaximizing true on the AI's turn, false on the human's turn.
 */
export function minimax(board: Board, depth: number, isMaximizing: boolean): number {
  const score = evaluateBoard(board);
  if (score === 10) return score - depth;
  if (score === -10) return score + depth;
  if (getAvailableMoves(board).length === 0) return 0;

  if (isMaximizing) {
    let best = -Infinity;
    for (const move of getAvailableMoves(board)) {
      best = Math.max(best, minimax(makeMove(board, move, AI_PLAYER), depth + 1, false));
    }
    return best;
  }

  let best = Infinity;
  for (const move of getAvailableMoves(board)) {
    best = Math.min(best, minimax(makeMove(board, move, HUMAN_PLAYER), depth + 1, true));
  }
  return best;
}

/**
 * Perfect play: tries every available move, scores the resulting position
 * with Minimax, and picks the best. Ties are broken toward the centre and
 * corners, which look more natural than edge moves.
 * Returns -1 only when there is no legal move.
 */
export function getBestMove(board: Board): number {
  const preferenceOrder = [4, 0, 2, 6, 8, 1, 3, 5, 7]; // centre, corners, edges
  let bestScore = -Infinity;
  let bestMove = -1;

  for (const move of preferenceOrder) {
    if (board[move] !== null) continue;
    const score = minimax(makeMove(board, move, AI_PLAYER), 0, false);
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }
  return bestMove;
}

/** Finds a move that wins immediately for `player`, or -1 if there is none. */
function findWinningMove(board: Board, player: Player): number {
  for (const move of getAvailableMoves(board)) {
    if (checkWinner(makeMove(board, move, player)) === player) return move;
  }
  return -1;
}

/**
 * Medium AI: sensible but beatable.
 *  1. Take an immediate win.
 *  2. Block the human's immediate win.
 *  3. Occasionally (MEDIUM_RANDOM_MOVE_CHANCE) play randomly — the mistake
 *     that gives the human a chance.
 *  4. Otherwise play strategically: centre, then a random corner, then an edge.
 */
function getMediumMove(board: Board): number {
  const winningMove = findWinningMove(board, AI_PLAYER);
  if (winningMove !== -1) return winningMove;

  const blockingMove = findWinningMove(board, HUMAN_PLAYER);
  if (blockingMove !== -1) return blockingMove;

  if (Math.random() < MEDIUM_RANDOM_MOVE_CHANCE) return getRandomMove(board);

  if (board[4] === null) return 4;

  const corners = [0, 2, 6, 8].filter((index) => board[index] === null);
  if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];

  return getRandomMove(board);
}

/**
 * Single entry point used by the game hook.
 * Returns a valid empty-cell index, or -1 when the game is already over.
 */
export function getAiMove(board: Board, difficulty: Difficulty): number {
  if (isGameOver(board)) return -1;
  switch (difficulty) {
    case "easy":
      return getRandomMove(board);
    case "medium":
      return getMediumMove(board);
    case "hard":
      return getBestMove(board);
  }
}
