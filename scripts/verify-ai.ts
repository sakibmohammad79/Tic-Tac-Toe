/**
 * Verification script for the game logic and AI engine.
 * Run with: pnpm test:ai
 *
 * Proves:
 *  1. All 8 winning combinations are detected for both players.
 *  2. Draw detection works.
 *  3. Hard AI (Minimax) NEVER loses — every possible human move sequence
 *     is enumerated exhaustively (human moves first).
 *  4. Medium AI takes an immediate win and blocks an immediate loss.
 *  5. Easy AI always returns a valid empty cell.
 */
import {
  WINNING_COMBINATIONS,
  checkDraw,
  checkWinner,
  getWinningCombination,
  isValidMove,
  makeMove,
  resetBoard,
} from "../src/lib/game-logic";
import { getAiMove, getAvailableMoves, getBestMove } from "../src/lib/ai-engine";
import type { Board, Player } from "../src/types/game";

let failures = 0;
function assert(condition: boolean, message: string): void {
  if (condition) {
    console.log(`  ✓ ${message}`);
  } else {
    failures += 1;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

function boardFrom(marks: Partial<Record<number, Player>>): Board {
  const board = resetBoard();
  for (const [index, player] of Object.entries(marks)) {
    if (player) board[Number(index)] = player;
  }
  return board;
}

console.log("1. Winning combinations");
for (const line of WINNING_COMBINATIONS) {
  for (const player of ["X", "O"] as Player[]) {
    const board = boardFrom({ [line[0]]: player, [line[1]]: player, [line[2]]: player });
    assert(
      checkWinner(board) === player &&
        JSON.stringify(getWinningCombination(board)) === JSON.stringify(line),
      `${player} wins on line [${line.join(", ")}]`,
    );
  }
}

console.log("2. Draw + move validity");
const drawBoard = boardFrom({
  0: "X", 1: "O", 2: "X",
  3: "X", 4: "O", 5: "O",
  6: "O", 7: "X", 8: "X",
});
assert(checkDraw(drawBoard) && checkWinner(drawBoard) === null, "full board with no line is a draw");
assert(!isValidMove(drawBoard, 0), "occupied cell is not a valid move");
const wonBoard = boardFrom({ 0: "X", 1: "X", 2: "X" });
assert(!isValidMove(wonBoard, 4), "no moves allowed after a win");
assert(makeMove(wonBoard, 4, "O") === wonBoard, "makeMove ignores invalid moves");

console.log("3. Hard AI exhaustive check (human X first, every possible line)");
let lines = 0;
let humanWins = 0;
let aiWins = 0;
let draws = 0;

function playOut(board: Board): void {
  // Human tries every available move.
  for (const move of getAvailableMoves(board)) {
    const afterHuman = makeMove(board, move, "X");
    if (checkWinner(afterHuman) === "X") {
      lines += 1;
      humanWins += 1;
      continue;
    }
    if (checkDraw(afterHuman)) {
      lines += 1;
      draws += 1;
      continue;
    }
    // Hard AI replies with its best move.
    const aiMove = getBestMove(afterHuman);
    if (aiMove === -1 || afterHuman[aiMove] !== null) {
      failures += 1;
      console.error(`  ✗ FAIL: Hard AI returned invalid move ${aiMove}`);
      continue;
    }
    const afterAi = makeMove(afterHuman, aiMove, "O");
    if (checkWinner(afterAi) === "O") {
      lines += 1;
      aiWins += 1;
      continue;
    }
    if (checkDraw(afterAi)) {
      lines += 1;
      draws += 1;
      continue;
    }
    playOut(afterAi);
  }
}
playOut(resetBoard());
console.log(
  `  exhaustive check: ${lines} game lines, ${aiWins} AI wins, ${draws} draws, ${humanWins} human wins vs Hard`,
);
assert(humanWins === 0, "Hard AI is unbeatable (0 human wins)");

console.log("4. Medium AI tactics");
// O to move can win immediately at index 2 (O O _). Medium must take it every time
// (the win check runs before the random-mistake roll).
const mediumWinBoard = boardFrom({ 0: "O", 1: "O", 3: "X", 4: "X", 8: "X" });
let mediumTookWin = true;
for (let i = 0; i < 200; i += 1) {
  if (getAiMove(mediumWinBoard, "medium") !== 2) mediumTookWin = false;
}
assert(mediumTookWin, "Medium takes the immediate winning move (200/200)");

// X threatens to win at index 2 (X X _); O has no win of its own. Medium must block.
const mediumBlockBoard = boardFrom({ 0: "X", 1: "X", 4: "O", 8: "O" });
let mediumBlocked = true;
for (let i = 0; i < 200; i += 1) {
  if (getAiMove(mediumBlockBoard, "medium") !== 2) mediumBlocked = false;
}
assert(mediumBlocked, "Medium blocks the immediate losing move (200/200)");

console.log("5. Easy AI validity");
let easyValid = true;
for (let i = 0; i < 1000; i += 1) {
  // Random mid-game boards.
  let board = resetBoard();
  const plies = Math.floor(Math.random() * 7);
  for (let p = 0; p < plies; p += 1) {
    const moves = getAvailableMoves(board);
    if (moves.length === 0) break;
    board = makeMove(board, moves[Math.floor(Math.random() * moves.length)], p % 2 === 0 ? "X" : "O");
    if (checkWinner(board)) break;
  }
  if (checkWinner(board) || checkDraw(board)) continue;
  const move = getAiMove(board, "easy");
  if (move === -1 || board[move] !== null) easyValid = false;
}
assert(easyValid, "Easy always returns a valid empty cell (1000 trials)");

if (failures > 0) {
  console.error(`\n${failures} check(s) FAILED`);
  process.exit(1);
}
console.log("\nAll checks passed.");
