"use client";

import { useMemo } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { PartyPopper, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface GameResultProps {
  /** Result headline, e.g. "You Win!" — null while the round is live. */
  message: string | null;
  onPlayAgain: () => void;
}

/**
 * Animated result banner under the board (the board stays fully visible)
 * with a Play Again action.
 */
export function GameResult({ message, onPlayAgain }: GameResultProps) {
  return (
    <AnimatePresence initial={false}>
      {message ? (
        <motion.div
          key="result"
          initial={{ opacity: 0, height: 0, y: 10 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0, y: 10 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="overflow-hidden"
        >
          <div className="mt-4 flex flex-col items-center justify-between gap-3 rounded-2xl border bg-gradient-to-r from-primary/15 via-accent/15 to-player-o/15 px-5 py-4 sm:flex-row">
            <p className="flex items-center gap-2 font-display text-lg font-bold">
              <PartyPopper className="h-5 w-5 text-accent" aria-hidden="true" />
              {message}
            </p>
            <Button onClick={onPlayAgain}>
              <RotateCcw aria-hidden="true" />
              Play Again
            </Button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

const CONFETTI_COLORS = ["#38bdf8", "#2f7bff", "#8b5cf6", "#e879f9", "#fbbf24"];

interface Particle {
  id: number;
  x: number;
  y: number;
  rotate: number;
  size: number;
  color: string;
  delay: number;
  round: boolean;
}

/**
 * Small confetti burst over the board card on a win.
 * Pure Framer Motion particles — no extra dependency — and it respects
 * prefers-reduced-motion by not rendering at all.
 */
/** Deterministic pseudo-random particles per round, so re-renders don't reshuffle. */
function createParticles(roundId: number): Particle[] {
  let seed = roundId * 9301 + 49297;
  const random = (): number => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  return Array.from({ length: 42 }, (_, id) => {
    const angle = random() * Math.PI * 2;
    const distance = 120 + random() * 220;
    return {
      id,
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance - 60,
      rotate: random() * 540 - 270,
      size: 5 + random() * 6,
      color: CONFETTI_COLORS[id % CONFETTI_COLORS.length],
      delay: random() * 0.12,
      round: random() > 0.5,
    };
  });
}

export function Celebration({ active, roundId }: { active: boolean; roundId: number }) {
  const reduceMotion = useReducedMotion();
  const particles = useMemo(() => createParticles(roundId), [roundId]);

  if (!active || reduceMotion) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden rounded-3xl"
      aria-hidden="true"
    >
      {particles.map((particle) => (
        <motion.span
          key={`${roundId}-${particle.id}`}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 1 }}
          animate={{
            x: particle.x,
            y: particle.y + 190,
            opacity: 0,
            rotate: particle.rotate,
            scale: 0.7,
          }}
          transition={{ duration: 1.5, delay: particle.delay, ease: [0.15, 0.6, 0.45, 1] }}
          style={{
            width: particle.size,
            height: particle.round ? particle.size : particle.size * 0.45,
            backgroundColor: particle.color,
            borderRadius: particle.round ? "50%" : 2,
          }}
          className="absolute"
        />
      ))}
    </div>
  );
}
