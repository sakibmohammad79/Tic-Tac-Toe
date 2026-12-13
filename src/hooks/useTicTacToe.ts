"use client";

import { useCallback, useEffect, useReducer } from "react";
import type {
  Board,
  Difficulty,
  GameMode,
  PersistedState,
  Player,
  RoundStatus,
  Scores,
  ScoresByMode,
} from "@/types/game";
import {
  checkDraw,
  checkWinner,
  getWinningCombination,
  isValidMove,
  makeMove,
  resetBoard,
  switchPlayer,
} from "@/lib/game-logic";
import { getAiMove } from "@/lib/ai-engine";
import { AI_MOVE_DELAY_MS, EMPTY_SCORES } from "@/lib/constants";
import {
  DEFAULT_PERSISTED_STATE,
  loadPersistedState,
  savePersistedState,
} from "@/lib/storage";

/**
 * All game state lives in one reducer, so every transition is explicit
 * and race conditions (rapid clicks, AI timer vs. mode switch) are
 * handled in exactly one place.
 */
interface GameState {
  board: Board;
  currentPlayer: Player;
  status: RoundStatus;
  winner: Player | null;
  winningLine: readonly [number, number, number] | null;
  mode: GameMode;
  difficulty: Difficulty;
  scores: ScoresByMode;
  /** Increments every round; lets the UI key animations per round. */
  roundId: number;
  /** False until saved state has been read from localStorage on the client. */
  hydrated: boolean;
}

type GameAction =
  | { type: "PLACE_MARK"; index: number; player: Player }
  | { type: "NEW_ROUND" }
  | { type: "SET_MODE"; mode: GameMode }
  | { type: "SET_DIFFICULTY"; difficulty: Difficulty }
  | { type: "RESET_SCORES" }
  | { type: "SET_ONLINE_SCORES"; scores: Scores }
  | { type: "HYDRATE"; persisted: PersistedState };

const initialState: GameState = {
  board: resetBoard(),
  currentPlayer: "X",
  status: "playing",
  winner: null,
  winningLine: null,
  mode: DEFAULT_PERSISTED_STATE.mode,
  difficulty: DEFAULT_PERSISTED_STATE.difficulty,
  scores: DEFAULT_PERSISTED_STATE.scores,
  roundId: 0,
  hydrated: false,
};

/** A clean round: empty board, X to move, scores untouched. */
function freshRound(state: GameState): GameState {
  return {
    ...state,
    board: resetBoard(),
    currentPlayer: "X",
    status: "playing",
    winner: null,
    winningLine: null,
    roundId: state.roundId + 1,
  };
}

function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "PLACE_MARK": {
      // Guards: round finished, wrong player's turn, occupied/invalid cell.
      // Any of these makes the action a no-op, so rapid clicks are harmless.
      if (state.status !== "playing") return state;
      if (action.player !== state.currentPlayer) return state;
      if (!isValidMove(state.board, action.index)) return state;

      const board = makeMove(state.board, action.index, action.player);
      const winner = checkWinner(board);
      const isDraw = winner === null && checkDraw(board);

      // The score is updated inside this same transition — the one and only
      // moment a round becomes finished — so it can never increment twice.
      let scores = state.scores;
      if (winner !== null || isDraw) {
        const current = state.scores[state.mode];
        const updated: Scores =
          winner === "X"
            ? { ...current, x: current.x + 1 }
            : winner === "O"
              ? { ...current, o: current.o + 1 }
              : { ...current, draws: current.draws + 1 };
        scores = { ...state.scores, [state.mode]: updated };
      }

      return {
        ...state,
        board,
        scores,
        winner,
        winningLine: winner ? getWinningCombination(board) : null,
        status: winner ? "won" : isDraw ? "draw" : "playing",
        currentPlayer:
          winner || isDraw ? state.currentPlayer : switchPlayer(state.currentPlayer),
      };
    }

    case "NEW_ROUND":
      return freshRound(state);

    case "SET_MODE":
      // Switching modes abandons the current board; each mode keeps its scores.
      return action.mode === state.mode
        ? state
        : freshRound({ ...state, mode: action.mode });

    case "SET_DIFFICULTY":
      // Changing difficulty restarts the round so the new AI starts clean.
      return action.difficulty === state.difficulty
        ? state
        : freshRound({ ...state, difficulty: action.difficulty });

    case "RESET_SCORES":
      return {
        ...state,
        scores: {
          pvp: { ...EMPTY_SCORES },
          pvc: { ...EMPTY_SCORES },
          online: { ...EMPTY_SCORES },
        },
      };

    case "SET_ONLINE_SCORES":
      // The online session (host) is the source of truth for online scores;
      // this just mirrors them here so they persist like the other modes.
      return { ...state, scores: { ...state.scores, online: action.scores } };

    case "HYDRATE":
      return {
        ...state,
        mode: action.persisted.mode,
        difficulty: action.persisted.difficulty,
        scores: action.persisted.scores,
        hydrated: true,
      };
  }
}

export interface UseTicTacToe {
  board: Board;
  currentPlayer: Player;
  status: RoundStatus;
  winner: Player | null;
  winningLine: readonly [number, number, number] | null;
  mode: GameMode;
  difficulty: Difficulty;
  /** Scores for the active mode. */
  scores: Scores;
  /** Scores for every mode (the online hook seeds/persists from here). */
  scoresByMode: ScoresByMode;
  roundId: number;
  /** True while the AI is about to move (input is blocked meanwhile). */
  isAiThinking: boolean;
  /** False until localStorage has been read on the client. */
  isHydrated: boolean;
  placeMark: (index: number) => void;
  newGame: () => void;
  restartRound: () => void;
  setMode: (mode: GameMode) => void;
  setDifficulty: (difficulty: Difficulty) => void;
  resetScores: () => void;
  /** Mirror authoritative online scores into persisted state. */
  setOnlineScores: (scores: Scores) => void;
}

export function useTicTacToe(): UseTicTacToe {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  // Restore saved mode/difficulty/scores once, on the client only.
  // Initial render matches the server (defaults), so no hydration mismatch.
  useEffect(() => {
    dispatch({ type: "HYDRATE", persisted: loadPersistedState() });
  }, []);

  // Persist whenever the saved fields change (after hydration, so we never
  // overwrite real saved data with the server-render defaults).
  useEffect(() => {
    if (!state.hydrated) return;
    savePersistedState({
      mode: state.mode,
      difficulty: state.difficulty,
      scores: state.scores,
    });
  }, [state.hydrated, state.mode, state.difficulty, state.scores]);

  const isAiTurn =
    state.mode === "pvc" && state.status === "playing" && state.currentPlayer === "O";

  // AI move: short natural delay with a thinking indicator. The cleanup
  // cancels the pending move if the user switches mode/difficulty or
  // restarts mid-think, so the AI can never move on a stale board.
  useEffect(() => {
    if (!isAiTurn) return;
    const boardSnapshot = state.board;
    const difficulty = state.difficulty;
    const timer = window.setTimeout(() => {
      const move = getAiMove(boardSnapshot, difficulty);
      if (move !== -1) dispatch({ type: "PLACE_MARK", index: move, player: "O" });
    }, AI_MOVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [isAiTurn, state.board, state.difficulty, state.roundId]);

  const placeMark = useCallback(
    (index: number) => {
      // Online moves go through useOnlineGame, never this reducer.
      if (state.mode === "online") return;
      // In PvC the human is always X; clicks during the AI's turn are ignored.
      if (state.mode === "pvc" && state.currentPlayer !== "X") return;
      dispatch({ type: "PLACE_MARK", index, player: state.currentPlayer });
    },
    [state.mode, state.currentPlayer],
  );

  const newGame = useCallback(() => dispatch({ type: "NEW_ROUND" }), []);
  const restartRound = useCallback(() => dispatch({ type: "NEW_ROUND" }), []);
  const setMode = useCallback(
    (mode: GameMode) => dispatch({ type: "SET_MODE", mode }),
    [],
  );
  const setDifficulty = useCallback(
    (difficulty: Difficulty) => dispatch({ type: "SET_DIFFICULTY", difficulty }),
    [],
  );
  const resetScores = useCallback(() => dispatch({ type: "RESET_SCORES" }), []);
  const setOnlineScores = useCallback(
    (scores: Scores) => dispatch({ type: "SET_ONLINE_SCORES", scores }),
    [],
  );

  return {
    board: state.board,
    currentPlayer: state.currentPlayer,
    status: state.status,
    winner: state.winner,
    winningLine: state.winningLine,
    mode: state.mode,
    difficulty: state.difficulty,
    scores: state.scores[state.mode],
    scoresByMode: state.scores,
    roundId: state.roundId,
    isAiThinking: isAiTurn,
    isHydrated: state.hydrated,
    placeMark,
    newGame,
    restartRound,
    setMode,
    setDifficulty,
    resetScores,
    setOnlineScores,
  };
}
