"use client";

import { motion } from "motion/react";
import { Bot, Globe, Users } from "lucide-react";
import type { GameMode } from "@/types/game";
import { cn } from "@/lib/utils";

interface GameModeSelectorProps {
  mode: GameMode;
  onChange: (mode: GameMode) => void;
}

const MODES: Array<{
  value: GameMode;
  label: string;
  shortLabel: string;
  icon: typeof Users;
}> = [
  { value: "pvp", label: "Player vs Player", shortLabel: "2 Players", icon: Users },
  { value: "pvc", label: "Player vs Computer", shortLabel: "vs Computer", icon: Bot },
  { value: "online", label: "Play Online", shortLabel: "Online", icon: Globe },
];

/** Segmented control with a sliding highlight. Switching resets the board. */
export function GameModeSelector({ mode, onChange }: GameModeSelectorProps) {
  return (
    <div
      role="tablist"
      aria-label="Game mode"
      className="grid grid-cols-3 gap-1 rounded-2xl border bg-card/60 p-1 backdrop-blur"
    >
      {MODES.map(({ value, label, shortLabel, icon: Icon }) => {
        const selected = mode === value;
        return (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-label={label}
            onClick={() => onChange(value)}
            className={cn(
              "relative flex h-11 items-center justify-center gap-1.5 rounded-xl px-1 text-[13px] font-semibold outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring sm:gap-2 sm:text-sm",
              selected ? "text-white" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {selected ? (
              <motion.span
                layoutId="mode-selector-pill"
                className="absolute inset-0 rounded-xl bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/30"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            ) : null}
            <Icon className="relative z-10 h-4 w-4" aria-hidden="true" />
            <span className="relative z-10 hidden sm:inline">{label}</span>
            <span className="relative z-10 sm:hidden">{shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
