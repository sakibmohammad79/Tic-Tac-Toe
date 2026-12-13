"use client";

import { AnimatePresence, motion } from "motion/react";
import { Handshake, Trophy } from "lucide-react";
import type { GameMode, Player, Scores } from "@/types/game";
import { cn } from "@/lib/utils";

interface ScoreBoardProps {
  mode: GameMode;
  scores: Scores;
  /** Online only: which mark is mine, so "Your Wins" follows me. */
  myMark?: Player | null;
}

/** Score number that flips when it changes. */
function AnimatedScore({ value }: { value: number }) {
  return (
    <span className="relative inline-flex h-9 items-center justify-center overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: 14, opacity: 0, scale: 0.8 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -14, opacity: 0, scale: 0.8 }}
          transition={{ type: "spring", stiffness: 500, damping: 32 }}
          className="font-display text-3xl font-bold tabular-nums"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

interface ScoreTileProps {
  label: string;
  value: number;
  tone: "x" | "o" | "draw";
}

function ScoreTile({ label, value, tone }: ScoreTileProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-0.5 rounded-2xl border bg-background/40 px-2 py-3",
        tone === "x" && "border-player-x/30",
        tone === "o" && "border-player-o/30",
      )}
    >
      <span
        className={cn(
          "flex min-h-8 flex-col items-center justify-center gap-0.5 text-center text-[11px] font-semibold uppercase leading-tight tracking-wider",
          tone === "x" && "text-player-x",
          tone === "o" && "text-player-o",
          tone === "draw" && "text-muted-foreground",
        )}
      >
        {tone === "draw" ? (
          <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {label}
      </span>
      <AnimatedScore value={value} />
    </div>
  );
}

/** Compact scoreboard; labels follow the active mode. Scores persist per mode. */
export function ScoreBoard({ mode, scores, myMark }: ScoreBoardProps) {
  const xLabel =
    mode === "pvc"
      ? "Your Wins"
      : mode === "online"
        ? myMark === "O"
          ? "Friend Wins"
          : "Your Wins"
        : "Player X Wins";
  const oLabel =
    mode === "pvc"
      ? "AI Wins"
      : mode === "online"
        ? myMark === "O"
          ? "Your Wins"
          : "Friend Wins"
        : "Player O Wins";
  return (
    <div className="grid grid-cols-3 gap-2.5" aria-label="Scoreboard">
      <ScoreTile label={xLabel} value={scores.x} tone="x" />
      <ScoreTile label="Draws" value={scores.draws} tone="draw" />
      <ScoreTile label={oLabel} value={scores.o} tone="o" />
    </div>
  );
}
