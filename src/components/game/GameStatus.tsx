"use client";

import { AnimatePresence, motion } from "motion/react";
import type { GameMode, Player, RoundStatus } from "@/types/game";
import { cn } from "@/lib/utils";

interface GameStatusProps {
  mode: GameMode;
  status: RoundStatus;
  winner: Player | null;
  currentPlayer: Player;
  isAiThinking: boolean;
  /** Online only: which mark is mine (host X, guest O). */
  myMark?: Player | null;
}

/** The exact status line shown above the board. */
export function statusText({
  mode,
  status,
  winner,
  currentPlayer,
  isAiThinking,
  myMark,
}: GameStatusProps): string {
  if (status === "draw") return "It's a Draw!";
  if (status === "won" && winner) {
    if (mode === "pvc") return winner === "X" ? "You Win!" : "AI Wins!";
    if (mode === "online") return winner === myMark ? "You Win!" : "Friend Wins!";
    return `Player ${winner} Wins!`;
  }
  if (mode === "pvc") return isAiThinking ? "AI is Thinking..." : "Your Turn";
  if (mode === "online") {
    return currentPlayer === myMark ? "Your Turn" : "Friend's Turn";
  }
  return `Player ${currentPlayer}'s Turn`;
}

function ThinkingDots() {
  return (
    <span className="ml-1 inline-flex items-end gap-1" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-player-o"
          animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </span>
  );
}

export function GameStatus(props: GameStatusProps) {
  const text = statusText(props);
  const accentPlayer: Player | null =
    props.status === "won"
      ? props.winner
      : props.status === "playing"
        ? props.currentPlayer
        : null;

  return (
    <div className="flex h-10 items-center justify-center" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={text}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className={cn(
            "flex items-center font-display text-xl font-bold tracking-tight sm:text-2xl",
            accentPlayer === "X" && "text-player-x",
            accentPlayer === "O" && "text-player-o",
          )}
        >
          {text}
          {props.isAiThinking ? <ThinkingDots /> : null}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
