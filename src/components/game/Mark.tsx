"use client";

import { motion, useReducedMotion } from "motion/react";
import type { Player } from "@/types/game";
import { cn } from "@/lib/utils";

interface MarkProps {
  player: Player;
  /** Ghost marks are the faint hover preview of the next move. */
  ghost?: boolean;
  className?: string;
}

/**
 * An X or O drawn as an SVG stroke that animates in, like being sketched.
 * X is vibrant blue, O is purple-pink.
 */
export function Mark({ player, ghost = false, className }: MarkProps) {
  const reduceMotion = useReducedMotion();
  const strokeClass = player === "X" ? "stroke-player-x" : "stroke-player-o";
  const duration = ghost || reduceMotion ? 0 : 0.32;

  if (player === "X") {
    return (
      <svg viewBox="0 0 100 100" className={cn("h-full w-full", className)} aria-hidden="true">
        <motion.path
          d="M 30 30 L 70 70"
          fill="none"
          strokeWidth={11}
          strokeLinecap="round"
          className={strokeClass}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration, ease: "easeOut" }}
        />
        <motion.path
          d="M 70 30 L 30 70"
          fill="none"
          strokeWidth={11}
          strokeLinecap="round"
          className={strokeClass}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration, delay: duration * 0.55, ease: "easeOut" }}
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 100 100" className={cn("h-full w-full", className)} aria-hidden="true">
      <motion.circle
        cx={50}
        cy={50}
        r={23}
        fill="none"
        strokeWidth={11}
        strokeLinecap="round"
        className={strokeClass}
        style={{ rotate: -90, transformOrigin: "center" }}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: duration * 1.4, ease: "easeOut" }}
      />
    </svg>
  );
}
