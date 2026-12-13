"use client";

import { motion } from "motion/react";
import { Bot, User } from "lucide-react";
import type { Player } from "@/types/game";
import { cn } from "@/lib/utils";
import { Mark } from "@/components/game/Mark";

interface PlayerCardProps {
  player: Player;
  name: string;
  subtitle: string;
  isActive: boolean;
  isWinner: boolean;
  isAi?: boolean;
  /** Online only: connection status dot next to the name. */
  connection?: "online" | "offline" | null;
}

/**
 * Player chip above the board. The active player glows in their colour;
 * the winner keeps the glow after the round ends.
 */
export function PlayerCard({
  player,
  name,
  subtitle,
  isActive,
  isWinner,
  isAi = false,
  connection = null,
}: PlayerCardProps) {
  const highlighted = isActive || isWinner;
  const Icon = isAi ? Bot : User;

  return (
    <motion.div
      animate={{ scale: highlighted ? 1.02 : 1, opacity: highlighted ? 1 : 0.65 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className={cn(
        "flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl border bg-card/60 px-3.5 py-3 backdrop-blur transition-shadow duration-300 sm:gap-3 sm:px-4",
        highlighted &&
          player === "X" &&
          "border-player-x/60 shadow-lg shadow-player-x/20",
        highlighted &&
          player === "O" &&
          "border-player-o/60 shadow-lg shadow-player-o/20",
      )}
      aria-current={isActive ? "true" : undefined}
    >
      <span className="h-6 w-6 shrink-0 sm:h-8 sm:w-8">
        <Mark player={player} ghost />
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 truncate font-display text-sm font-bold sm:text-base">
          {name}
          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          {connection ? (
            <span
              role="img"
              aria-label={connection === "online" ? "Connected" : "Disconnected"}
              title={connection === "online" ? "Connected" : "Disconnected"}
              className={cn(
                "h-2 w-2 shrink-0 rounded-full",
                connection === "online"
                  ? "bg-emerald-400 shadow-[0_0_6px] shadow-emerald-400/70"
                  : "bg-muted-foreground/50",
              )}
            />
          ) : null}
        </span>
        <span className="block truncate text-[11px] text-muted-foreground sm:text-xs">{subtitle}</span>
      </span>
      {highlighted ? (
        <span
          className={cn(
            "ml-auto hidden h-2.5 w-2.5 shrink-0 animate-pulse rounded-full min-[420px]:block",
            player === "X" ? "bg-player-x" : "bg-player-o",
          )}
          aria-hidden="true"
        />
      ) : null}
    </motion.div>
  );
}
