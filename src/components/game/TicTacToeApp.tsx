"use client";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Brain, Gauge, Globe, Loader2, Sprout } from "lucide-react";
import type { GameMode } from "@/types/game";
import { useTicTacToe } from "@/hooks/useTicTacToe";
import { useOnlineGame } from "@/hooks/useOnlineGame";
import { DIFFICULTY_LABELS } from "@/lib/constants";
import { roomCodeFromUrl } from "@/lib/online";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GameHeader } from "@/components/game/GameHeader";
import { GameModeSelector } from "@/components/game/GameModeSelector";
import { PlayerCard } from "@/components/game/PlayerCard";
import { GameStatus, statusText } from "@/components/game/GameStatus";
import { GameBoard } from "@/components/game/GameBoard";
import { Celebration, GameResult } from "@/components/game/GameResult";
import { ScoreBoard } from "@/components/game/ScoreBoard";
import { DifficultySelector } from "@/components/game/DifficultySelector";
import { GameControls } from "@/components/game/GameControls";
import { OnlineLobby } from "@/components/game/OnlineLobby";
import {
  FloatingReactions,
  FriendLeftBanner,
  OnlineNotice,
  OnlineRequestBanner,
  OnlineSessionBar,
  ReactionBar,
} from "@/components/game/OnlinePanels";

/** Soft coloured glows behind the glass cards. Pure decoration. */
function BackgroundDecor() {
  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <div className="absolute -top-40 left-1/2 h-96 w-[42rem] -translate-x-1/2 rounded-full bg-primary/20 blur-3xl dark:bg-primary/25" />
      <div className="absolute -bottom-48 -left-32 h-80 w-80 rounded-full bg-accent/15 blur-3xl dark:bg-accent/20" />
      <div className="absolute -bottom-40 -right-24 h-80 w-80 rounded-full bg-player-o/10 blur-3xl dark:bg-player-o/15" />
    </div>
  );
}

function HowToPlayDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>How to play</DialogTitle>
          <DialogDescription>
            Get three of your marks in a row — across, down or diagonally —
            before your opponent does. X always moves first.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-3 text-sm leading-relaxed">
          <li>
            <strong className="font-semibold">Player vs Player:</strong> two
            people share this device, taking turns as X and O.
          </li>
          <li>
            <strong className="font-semibold">Player vs Computer:</strong> you
            play X against the AI&apos;s O.
          </li>
          <li className="flex gap-2.5">
            <Globe
              className="mt-0.5 h-4 w-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>
              <strong className="font-semibold">Play Online:</strong> create a
              room and send your friend the code or invite link — or join their
              room with their code. The host plays X and moves first. No account
              needed; the game connects browser to browser.
            </span>
          </li>
        </ul>
        <Separator />
        <ul className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
          <li className="flex gap-2.5">
            <Sprout
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500"
              aria-hidden="true"
            />
            <span>
              <strong className="text-foreground">Easy</strong> plays random
              moves.
            </span>
          </li>
          <li className="flex gap-2.5">
            <Gauge
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
              aria-hidden="true"
            />
            <span>
              <strong className="text-foreground">Medium</strong> takes wins and
              blocks yours, but sometimes slips up.
            </span>
          </li>
          <li className="flex gap-2.5">
            <Brain
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-500"
              aria-hidden="true"
            />
            <span>
              <strong className="text-foreground">Hard</strong> uses the Minimax
              algorithm and plays perfectly — the best you can do is draw.
            </span>
          </li>
        </ul>
        <p className="text-sm text-muted-foreground">
          Scores, mode, difficulty and theme are saved in your browser
          automatically.
        </p>
        <Button onClick={() => onOpenChange(false)} className="w-full">
          Got it
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export function TicTacToeApp() {
  const game = useTicTacToe();
  const online = useOnlineGame({
    active: game.mode === "online",
    initialScores: game.scoresByMode.online,
    onScoresChange: game.setOnlineScores,
  });
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [pendingMode, setPendingMode] = useState<GameMode | null>(null);
  // Invite link (?room=CODE): read once on the client. The board area only
  // renders after hydration, so this can't cause a hydration mismatch.
  const [inviteCode] = useState<string | null>(() =>
    typeof window === "undefined" ? null : roomCodeFromUrl(),
  );
  const [friendLeftWaiting, setFriendLeftWaiting] = useState(false);
  const inviteHandledRef = useRef(false);
  const { isHydrated, mode, setMode } = game;

  // An invite link wins over the saved mode: open in Play Online, join-ready.
  useEffect(() => {
    if (!isHydrated || inviteHandledRef.current) return;
    inviteHandledRef.current = true;
    if (inviteCode && mode !== "online") setMode("online");
  }, [isHydrated, inviteCode, mode, setMode]);

  // The "wait for rejoin" choice resets whenever the friend situation changes.
  const [prevOnlinePhase, setPrevOnlinePhase] = useState(online.phase);
  if (online.phase !== prevOnlinePhase) {
    setPrevOnlinePhase(online.phase);
    if (online.phase !== "friend-left") setFriendLeftWaiting(false);
  }

  const isOnline = game.mode === "online";
  const onlineState = online.gameState;
  const inRoom =
    isOnline &&
    (online.phase === "connected" || online.phase === "friend-left");

  // One view model for the board area, whichever mode is active.
  const board = inRoom && onlineState ? onlineState.board : game.board;
  const currentPlayer =
    inRoom && onlineState ? onlineState.currentPlayer : game.currentPlayer;
  const status = inRoom && onlineState ? onlineState.status : game.status;
  const winner = inRoom && onlineState ? onlineState.winner : game.winner;
  const winningLine =
    inRoom && onlineState ? onlineState.winningLine : game.winningLine;
  const roundId = inRoom && onlineState ? onlineState.round : game.roundId;
  const scores = isOnline
    ? (onlineState?.scores ?? game.scoresByMode.online)
    : game.scores;

  const isFinished = status !== "playing";
  const inputLocked = isOnline
    ? online.phase !== "connected" ||
      isFinished ||
      currentPlayer !== online.myMark ||
      online.pendingCell !== null
    : isFinished || game.isAiThinking;
  const celebrate =
    status === "won" &&
    (isOnline
      ? winner === online.myMark
      : !(game.mode === "pvc" && winner === "O"));
  const resultMessage = isFinished
    ? statusText({
        mode: game.mode,
        status,
        winner,
        currentPlayer,
        isAiThinking: false,
        myMark: online.myMark,
      })
    : null;

  /** Switching away mid-online-game asks first; otherwise it just leaves. */
  const handleModeChange = (next: GameMode) => {
    if (next === game.mode) return;
    const gameInProgress =
      isOnline &&
      online.phase === "connected" &&
      onlineState?.status === "playing" &&
      onlineState.board.some((cell) => cell !== null);
    if (gameInProgress) {
      setPendingMode(next);
      setLeaveConfirmOpen(true);
      return;
    }
    game.setMode(next);
  };

  const handleResetScoresConfirm = () => {
    if (isOnline && online.phase === "connected") {
      // Online scores belong to both players — resetting needs agreement.
      online.requestResetScores();
    } else {
      game.resetScores();
    }
  };

  const onlineConnected = isOnline && online.phase === "connected";
  const roundAction = isOnline ? online.requestRematch : game.newGame;

  return (
    <MotionConfig reducedMotion="user">
      <BackgroundDecor />
      <main className="relative mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-10">
        <GameHeader
          onHowToPlay={() => setHowToPlayOpen(true)}
          onResetScores={() => setResetDialogOpen(true)}
        />

        {!game.isHydrated ? (
          <Card
            className="flex flex-1 items-center justify-center py-24"
            aria-busy="true"
          >
            <p className="animate-pulse font-display text-lg font-semibold text-muted-foreground">
              Loading your game…
            </p>
          </Card>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="flex flex-col gap-5"
          >
            <GameModeSelector mode={game.mode} onChange={handleModeChange} />

            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
              {/* Board card */}
              <Card className="relative overflow-hidden">
                <Celebration active={celebrate} roundId={roundId} />
                {isOnline ? (
                  <FloatingReactions reactions={online.reactions} />
                ) : null}
                <CardContent className="flex flex-col gap-4 p-4 sm:p-6">
                  {isOnline && !inRoom ? (
                    <OnlineLobby
                      phase={online.phase}
                      roomCode={online.roomCode}
                      error={online.error}
                      notice={online.notice}
                      inviteCode={inviteCode}
                      onCreate={online.createRoom}
                      onJoin={online.joinRoom}
                      onCancel={online.leave}
                      onClearNotice={online.clearNotice}
                    />
                  ) : (
                    <>
                      {inRoom ? (
                        <OnlineSessionBar
                          roomCode={online.roomCode}
                          connected={online.phase === "connected"}
                          onLeave={online.leave}
                        />
                      ) : null}

                      <div className="flex gap-3">
                        <PlayerCard
                          player="X"
                          name={
                            isOnline
                              ? online.myMark === "X"
                                ? "You (X)"
                                : "Friend (X)"
                              : game.mode === "pvc"
                                ? "You"
                                : "Player X"
                          }
                          subtitle={
                            isOnline ? "Host · moves first" : "Moves first"
                          }
                          isActive={
                            status === "playing" && currentPlayer === "X"
                          }
                          isWinner={winner === "X"}
                          connection={
                            isOnline
                              ? online.role === "host" ||
                                online.phase === "connected"
                                ? "online"
                                : "offline"
                              : null
                          }
                        />
                        <PlayerCard
                          player="O"
                          name={
                            isOnline
                              ? online.myMark === "O"
                                ? "You (O)"
                                : "Friend (O)"
                              : game.mode === "pvc"
                                ? "AI"
                                : "Player O"
                          }
                          subtitle={
                            isOnline
                              ? "Guest"
                              : game.mode === "pvc"
                                ? `${DIFFICULTY_LABELS[game.difficulty]} AI`
                                : "Moves second"
                          }
                          isActive={
                            status === "playing" && currentPlayer === "O"
                          }
                          isWinner={winner === "O"}
                          isAi={game.mode === "pvc"}
                          connection={
                            isOnline
                              ? online.role === "guest" ||
                                online.phase === "connected"
                                ? "online"
                                : "offline"
                              : null
                          }
                        />
                      </div>

                      {inRoom && online.phase === "friend-left" ? (
                        <FriendLeftBanner
                          roomCode={online.roomCode}
                          waiting={friendLeftWaiting}
                          onWait={() => setFriendLeftWaiting(true)}
                          onLeave={online.leave}
                        />
                      ) : null}
                      {inRoom ? (
                        <>
                          <OnlineRequestBanner
                            incoming={online.incomingRequest}
                            outgoing={online.outgoingRequest}
                            onRespond={online.respondToRequest}
                          />
                          <OnlineNotice notice={online.notice} />
                        </>
                      ) : null}

                      {inRoom && !onlineState ? (
                        <div
                          className="flex flex-col items-center gap-3 py-16 text-center"
                          aria-busy="true"
                        >
                          <Loader2
                            className="h-8 w-8 animate-spin text-primary"
                            aria-hidden="true"
                          />
                          <p className="font-display text-lg font-bold">
                            Connected — syncing the game…
                          </p>
                        </div>
                      ) : (
                        <>
                          <GameStatus
                            mode={game.mode}
                            status={status}
                            winner={winner}
                            currentPlayer={currentPlayer}
                            isAiThinking={game.isAiThinking}
                            myMark={online.myMark}
                          />

                          <GameBoard
                            board={board}
                            currentPlayer={currentPlayer}
                            winner={winner}
                            winningLine={winningLine}
                            inputLocked={inputLocked}
                            onSelectCell={
                              isOnline ? online.placeMark : game.placeMark
                            }
                            pendingIndex={isOnline ? online.pendingCell : null}
                            pendingPlayer={online.myMark}
                          />

                          {onlineConnected ? (
                            <ReactionBar onReact={online.sendReaction} />
                          ) : null}

                          <GameResult
                            message={
                              inRoom && online.phase !== "connected"
                                ? null
                                : resultMessage
                            }
                            onPlayAgain={roundAction}
                          />
                        </>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Sidebar */}
              <div className="flex flex-col gap-5">
                <Card>
                  <CardHeader className="flex-row items-center justify-between space-y-0">
                    <CardTitle>Scoreboard</CardTitle>
                    <Badge variant="secondary">
                      {game.mode === "pvc"
                        ? "vs Computer"
                        : game.mode === "online"
                          ? "Online"
                          : "2 Players"}
                    </Badge>
                  </CardHeader>
                  <CardContent>
                    <ScoreBoard
                      mode={game.mode}
                      scores={scores}
                      myMark={online.myMark}
                    />
                  </CardContent>
                </Card>

                <AnimatePresence initial={false}>
                  {game.mode === "pvc" ? (
                    <motion.div
                      key="difficulty"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3, ease: "easeOut" }}
                      className="overflow-hidden"
                    >
                      <Card>
                        <CardHeader>
                          <CardTitle>AI Difficulty</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <DifficultySelector
                            difficulty={game.difficulty}
                            onChange={game.setDifficulty}
                          />
                        </CardContent>
                      </Card>
                    </motion.div>
                  ) : null}
                </AnimatePresence>

                <Card>
                  <CardHeader>
                    <CardTitle>Controls</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <GameControls
                      onNewGame={roundAction}
                      onRestartRound={
                        isOnline ? online.requestRematch : game.restartRound
                      }
                      onResetScores={() => setResetDialogOpen(true)}
                      roundControlsDisabled={isOnline && !onlineConnected}
                    />
                    {onlineConnected ? (
                      <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
                        New Game and Restart ask your friend for a rematch —
                        both of you agree before the board resets.
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              </div>
            </div>

            <SpeedInsights />
            <Analytics />

            {/* <p className="text-center text-xs text-muted-foreground">
              {isOnline
                ? "Online games connect browser to browser — no account needed. The host plays X and moves first."
                : "Scores and preferences are saved on this device. Hard mode plays perfect Minimax — a draw is a victory."}
            </p> */}
            <p className="text-center text-xs text-muted-foreground pt-12">
              All rights reserved Md. Sakib © 2026.
            </p>
          </motion.div>
        )}
      </main>

      <AlertDialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {onlineConnected
                ? "Ask to reset the scores?"
                : "Reset all scores?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {onlineConnected
                ? "Online scores belong to both players, so your friend needs to agree before they reset."
                : "This clears the win and draw counts for Player vs Player, Player vs Computer and Online. The current board is not affected. This cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground shadow-destructive/25 hover:bg-destructive/90"
              onClick={handleResetScoresConfirm}
            >
              {onlineConnected ? "Ask friend" : "Reset scores"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={leaveConfirmOpen} onOpenChange={setLeaveConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave the online game?</AlertDialogTitle>
            <AlertDialogDescription>
              You&apos;re in the middle of a game with your friend. Switching
              modes will leave the room and end the game for both of you.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay in the game</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground shadow-destructive/25 hover:bg-destructive/90"
              onClick={() => {
                if (pendingMode) game.setMode(pendingMode);
                setPendingMode(null);
              }}
            >
              Leave game
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <HowToPlayDialog open={howToPlayOpen} onOpenChange={setHowToPlayOpen} />
    </MotionConfig>
  );
}
