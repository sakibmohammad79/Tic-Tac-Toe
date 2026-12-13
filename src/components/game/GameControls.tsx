"use client";

import { Play, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface GameControlsProps {
  onNewGame: () => void;
  onRestartRound: () => void;
  onResetScores: () => void;
  /** Online lobby: no round to restart until a friend is connected. */
  roundControlsDisabled?: boolean;
}

/**
 * Round controls. New Game starts a fresh round with X to move;
 * Restart Round clears the current board. Both keep the scores.
 * Reset Scores asks for confirmation (handled by the parent dialog).
 */
export function GameControls({
  onNewGame,
  onRestartRound,
  onResetScores,
  roundControlsDisabled = false,
}: GameControlsProps) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="grid grid-cols-2 gap-2.5">
        <Button onClick={onNewGame} className="h-12" disabled={roundControlsDisabled}>
          <Play aria-hidden="true" />
          New Game
        </Button>
        <Button
          variant="outline"
          onClick={onRestartRound}
          className="h-12"
          disabled={roundControlsDisabled}
        >
          <RotateCcw aria-hidden="true" />
          Restart Round
        </Button>
      </div>
      <Button
        variant="ghost"
        onClick={onResetScores}
        className="h-10 text-muted-foreground hover:text-destructive"
      >
        <Trash2 aria-hidden="true" />
        Reset Scores
      </Button>
    </div>
  );
}
