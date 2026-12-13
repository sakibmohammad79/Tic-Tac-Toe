"use client";

import { memo } from "react";
import { motion } from "motion/react";
import type { CellValue, Player } from "@/types/game";
import { cn } from "@/lib/utils";
import { Mark } from "@/components/game/Mark";

interface GameCellProps {
  index: number;
  value: CellValue;
  /** Player whose mark is previewed on hover (null = no preview). */
  ghostPlayer: Player | null;
  isWinningCell: boolean;
  winner: Player | null;
  disabled: boolean;
  onSelect: (index: number) => void;
  /** Online guest: I just played here, waiting for the host to confirm. */
  pendingPlayer?: Player | null;
}

const ROW_NAMES = ["top", "middle", "bottom"];
const COLUMN_NAMES = ["left", "centre", "right"];

function cellLabel(index: number, value: CellValue): string {
  const position = `${ROW_NAMES[Math.floor(index / 3)]} ${COLUMN_NAMES[index % 3]}`;
  return value ? `${position} cell, ${value}` : `${position} cell, empty`;
}

/**
 * One board cell. A real <button> for keyboard/touch support; occupied or
 * finished cells use aria-disabled (still focusable, clicks are ignored by
 * the game reducer) rather than the disabled attribute.
 */
export const GameCell = memo(function GameCell({
  index,
  value,
  ghostPlayer,
  isWinningCell,
  winner,
  disabled,
  onSelect,
  pendingPlayer = null,
}: GameCellProps) {
  const isEmpty = value === null;

  return (
    <motion.button
      type="button"
      aria-label={cellLabel(index, value)}
      aria-disabled={disabled || !isEmpty}
      onClick={() => onSelect(index)}
      whileTap={isEmpty && !disabled ? { scale: 0.96 } : undefined}
      animate={isWinningCell ? { scale: [1, 1.05, 1] } : { scale: 1 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className={cn(
        "group relative aspect-square w-full touch-manipulation rounded-2xl border bg-foreground/[0.03] p-[16%] outline-none transition-colors duration-200 dark:bg-white/[0.04]",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        isEmpty && !disabled
          ? "cursor-pointer hover:border-primary/50 hover:bg-primary/[0.07]"
          : "cursor-default",
        isWinningCell &&
          winner === "X" &&
          "border-player-x/70 bg-player-x/15 shadow-lg shadow-player-x/20",
        isWinningCell &&
          winner === "O" &&
          "border-player-o/70 bg-player-o/15 shadow-lg shadow-player-o/20",
      )}
    >
      {value ? (
        <Mark player={value} />
      ) : pendingPlayer ? (
        <span className="block h-full w-full animate-pulse opacity-40">
          <Mark player={pendingPlayer} ghost />
        </span>
      ) : ghostPlayer ? (
        <span className="block h-full w-full opacity-0 transition-opacity duration-150 [@media(hover:hover)]:group-hover:opacity-25">
          <Mark player={ghostPlayer} ghost />
        </span>
      ) : null}
    </motion.button>
  );
});
