"use client";

import { motion } from "motion/react";
import type { Board, Player } from "@/types/game";
import { GameCell } from "@/components/game/GameCell";

interface GameBoardProps {
  board: Board;
  currentPlayer: Player;
  winner: Player | null;
  winningLine: readonly [number, number, number] | null;
  /** True when no human move is accepted (AI thinking / round over). */
  inputLocked: boolean;
  onSelectCell: (index: number) => void;
  /** Online guest: cell awaiting host confirmation (pulsing ghost mark). */
  pendingIndex?: number | null;
  pendingPlayer?: Player | null;
}

/** Centre of a cell in a 300x300 coordinate space (100 per cell). */
function cellCentre(index: number): { x: number; y: number } {
  return { x: (index % 3) * 100 + 50, y: Math.floor(index / 3) * 100 + 50 };
}

/** Strike-through line across the winning cells, extended a little past each end. */
function WinningLine({
  line,
  winner,
}: {
  line: readonly [number, number, number];
  winner: Player;
}) {
  const start = cellCentre(line[0]);
  const end = cellCentre(line[2]);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy) || 1;
  const extend = 26;
  const x1 = start.x - (dx / length) * extend;
  const y1 = start.y - (dy / length) * extend;
  const x2 = end.x + (dx / length) * extend;
  const y2 = end.y + (dy / length) * extend;

  return (
    <svg
      viewBox="0 0 300 300"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <motion.line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        strokeWidth={7}
        strokeLinecap="round"
        className={winner === "X" ? "stroke-player-x" : "stroke-player-o"}
        style={{ filter: "drop-shadow(0 0 10px rgb(0 0 0 / 0.35))" }}
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 0.95 }}
        transition={{ duration: 0.45, delay: 0.15, ease: "easeOut" }}
      />
    </svg>
  );
}

export function GameBoard({
  board,
  currentPlayer,
  winner,
  winningLine,
  inputLocked,
  onSelectCell,
  pendingIndex = null,
  pendingPlayer = null,
}: GameBoardProps) {
  return (
    <div className="relative mx-auto w-full max-w-[min(26rem,100%)]">
      <div
        role="grid"
        aria-label="Tic Tac Toe board"
        className="grid grid-cols-3 gap-2.5 sm:gap-3"
      >
        {board.map((value, index) => (
          <GameCell
            key={index}
            index={index}
            value={value}
            ghostPlayer={!inputLocked && value === null ? currentPlayer : null}
            isWinningCell={winningLine?.includes(index) ?? false}
            winner={winner}
            disabled={inputLocked}
            onSelect={onSelectCell}
            pendingPlayer={pendingIndex === index ? pendingPlayer : null}
          />
        ))}
      </div>
      {winningLine && winner ? <WinningLine line={winningLine} winner={winner} /> : null}
    </div>
  );
}
