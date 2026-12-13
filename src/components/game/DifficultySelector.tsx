"use client";

import { motion } from "motion/react";
import { Brain, Gauge, Sprout } from "lucide-react";
import type { Difficulty } from "@/types/game";
import { DIFFICULTY_DESCRIPTIONS, DIFFICULTY_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface DifficultySelectorProps {
  difficulty: Difficulty;
  onChange: (difficulty: Difficulty) => void;
}

const OPTIONS: Array<{ value: Difficulty; icon: typeof Sprout }> = [
  { value: "easy", icon: Sprout },
  { value: "medium", icon: Gauge },
  { value: "hard", icon: Brain },
];

/**
 * AI difficulty picker (Player vs Computer only).
 * Changing difficulty restarts the current round.
 */
export function DifficultySelector({ difficulty, onChange }: DifficultySelectorProps) {
  return (
    <div>
      <div
        role="radiogroup"
        aria-label="AI difficulty"
        className="grid grid-cols-3 gap-1 rounded-2xl border bg-background/40 p-1"
      >
        {OPTIONS.map(({ value, icon: Icon }) => {
          const selected = difficulty === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(value)}
              className={cn(
                "relative flex h-10 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring",
                selected
                  ? "text-white"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {selected ? (
                <motion.span
                  layoutId="difficulty-pill"
                  className={cn(
                    "absolute inset-0 rounded-xl shadow-lg",
                    value === "easy" && "bg-emerald-500 shadow-emerald-500/30",
                    value === "medium" && "bg-amber-500 shadow-amber-500/30",
                    value === "hard" && "bg-rose-500 shadow-rose-500/30",
                  )}
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              ) : null}
              <Icon className="relative z-10 h-4 w-4" aria-hidden="true" />
              <span className="relative z-10">{DIFFICULTY_LABELS[value]}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-center text-xs leading-relaxed text-muted-foreground">
        {DIFFICULTY_DESCRIPTIONS[difficulty]}
      </p>
    </div>
  );
}
