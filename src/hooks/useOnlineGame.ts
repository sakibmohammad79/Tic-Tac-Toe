"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DataConnection, Peer } from "peerjs";
import type { Player, Scores } from "@/types/game";
import {
  checkDraw,
  checkWinner,
  getWinningCombination,
  isValidMove,
  makeMove,
  resetBoard,
  switchPlayer,
} from "@/lib/game-logic";
import { EMPTY_SCORES } from "@/lib/constants";
import {
  generateRoomCode,
  loadPeerConstructor,
  parseOnlineMessage,
  peerIdForRoom,
  type OnlineGameState,
  type OnlineMessage,
  type OnlineRequestKind,
  type OnlineRole,
} from "@/lib/online";

/**
 * Online session state machine (PeerJS / WebRTC, host is source of truth).
 *
 * - Host creates a room (peer ID derived from the room code), plays X.
 * - Guest joins with the code, plays O, sends move intents.
 * - Host validates every move with the normal game rules and broadcasts
 *   the full authoritative state after each change, so both boards are
 *   identical by construction. No optimistic updates on the guest — the
 *   data channel is fast enough that a brief pending marker is plenty.
 * - Rematch and score reset need both players to agree (request/accept),
 *   so neither side can wipe the board or scores unilaterally.
 */

export type OnlinePhase =
  | "idle" // lobby: choose create or join
  | "creating" // registering the room with the broker
  | "waiting" // host: room open, friend hasn't joined yet
  | "joining" // guest: connecting to the host
  | "connected" // game live
  | "friend-left"; // host: guest disconnected, room still open for rejoin

export interface FloatingReaction {
  id: number;
  emoji: string;
  /** True when I sent it (renders on my side), false for my friend's. */
  mine: boolean;
}

interface UseOnlineGameOptions {
  /** False when another mode is selected — leaving online closes the room. */
  active: boolean;
  /** Saved online scores; the host seeds the session from these. */
  initialScores: Scores;
  /** Called with authoritative scores so they persist like other modes. */
  onScoresChange: (scores: Scores) => void;
}

const JOIN_TIMEOUT_MS = 15_000;
const CREATE_TIMEOUT_MS = 15_000;
/** Grace period after ICE reports "disconnected" before declaring them gone. */
const ICE_GRACE_MS = 4_000;
const PENDING_MOVE_TIMEOUT_MS = 3_000;
const REACTION_LIFETIME_MS = 2_200;
const MAX_CODE_ATTEMPTS = 5;

function freshOnlineState(scores: Scores, round: number): OnlineGameState {
  return {
    board: resetBoard(),
    currentPlayer: "X",
    status: "playing",
    winner: null,
    winningLine: null,
    scores,
    round,
  };
}

export interface UseOnlineGame {
  phase: OnlinePhase;
  role: OnlineRole | null;
  /** My mark in this room (host X, guest O); null in the lobby. */
  myMark: Player | null;
  roomCode: string | null;
  /** Authoritative game state; null until a session starts/syncs. */
  gameState: OnlineGameState | null;
  /** Friendly error for the lobby (join failed, broker unreachable…). */
  error: string | null;
  /** Friendly notice (host left, request declined…). */
  notice: string | null;
  /** Guest only: cell I just played, waiting for the host to confirm. */
  pendingCell: number | null;
  incomingRequest: OnlineRequestKind | null;
  outgoingRequest: OnlineRequestKind | null;
  reactions: FloatingReaction[];
  createRoom: () => void;
  joinRoom: (code: string) => void;
  leave: () => void;
  placeMark: (index: number) => void;
  requestRematch: () => void;
  requestResetScores: () => void;
  respondToRequest: (accept: boolean) => void;
  sendReaction: (emoji: string) => void;
  clearNotice: () => void;
}

export function useOnlineGame({
  active,
  initialScores,
  onScoresChange,
}: UseOnlineGameOptions): UseOnlineGame {
  const [phase, setPhase] = useState<OnlinePhase>("idle");
  const [role, setRole] = useState<OnlineRole | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [gameState, setGameState] = useState<OnlineGameState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingCell, setPendingCell] = useState<number | null>(null);
  const [incomingRequest, setIncomingRequest] = useState<OnlineRequestKind | null>(null);
  const [outgoingRequest, setOutgoingRequest] = useState<OnlineRequestKind | null>(null);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);

  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  /** Incremented on every leave/new session so stale async callbacks no-op. */
  const generationRef = useRef(0);
  const phaseRef = useRef<OnlinePhase>("idle");
  const roleRef = useRef<OnlineRole | null>(null);
  const gameStateRef = useRef<OnlineGameState | null>(null);
  const incomingRef = useRef<OnlineRequestKind | null>(null);
  const outgoingRef = useRef<OnlineRequestKind | null>(null);
  const initialScoresRef = useRef(initialScores);
  const onScoresChangeRef = useRef(onScoresChange);
  const timersRef = useRef<number[]>([]);
  const reactionIdRef = useRef(0);

  useEffect(() => {
    initialScoresRef.current = initialScores;
  }, [initialScores]);
  useEffect(() => {
    onScoresChangeRef.current = onScoresChange;
  }, [onScoresChange]);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const updatePhase = useCallback((next: OnlinePhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const updateGameState = useCallback((next: OnlineGameState | null) => {
    gameStateRef.current = next;
    setGameState(next);
  }, []);

  const updateIncoming = useCallback((next: OnlineRequestKind | null) => {
    incomingRef.current = next;
    setIncomingRequest(next);
  }, []);

  const updateOutgoing = useCallback((next: OnlineRequestKind | null) => {
    outgoingRef.current = next;
    setOutgoingRequest(next);
  }, []);

  const send = useCallback((message: OnlineMessage) => {
    const conn = connRef.current;
    if (conn?.open) {
      try {
        void conn.send(message);
      } catch {
        // Channel died mid-send; close/ICE handlers will tidy up.
      }
    }
  }, []);

  const addReaction = useCallback(
    (emoji: string, mine: boolean) => {
      const id = ++reactionIdRef.current;
      setReactions((current) => [...current.slice(-5), { id, emoji, mine }]);
      later(() => {
        setReactions((current) => current.filter((reaction) => reaction.id !== id));
      }, REACTION_LIFETIME_MS);
    },
    [later],
  );

  const showNotice = useCallback(
    (text: string, transient = false) => {
      setNotice(text);
      if (transient) {
        later(() => {
          setNotice((current) => (current === text ? null : current));
        }, 5_000);
      }
    },
    [later],
  );

  /** Tears down peer + connection and returns to the lobby. */
  const teardown = useCallback(
    (options?: { error?: string; notice?: string }) => {
      generationRef.current += 1;
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      try {
        connRef.current?.close();
      } catch {
        // Already gone.
      }
      try {
        peerRef.current?.destroy();
      } catch {
        // Already gone.
      }
      connRef.current = null;
      peerRef.current = null;
      roleRef.current = null;
      setRole(null);
      setRoomCode(null);
      updateGameState(null);
      updateIncoming(null);
      updateOutgoing(null);
      setPendingCell(null);
      setReactions([]);
      setError(options?.error ?? null);
      setNotice(options?.notice ?? null);
      updatePhase("idle");
    },
    [updateGameState, updateIncoming, updateOutgoing, updatePhase],
  );

  const leave = useCallback(() => {
    // Say goodbye first so the friend sees it instantly, not via timeout.
    send({ type: "leave" });
    teardown();
  }, [send, teardown]);

  // Switching to another mode leaves the room; unmounting does too.
  useEffect(() => {
    if (!active && phaseRef.current !== "idle") leave();
  }, [active, leave]);
  useEffect(() => {
    return () => {
      generationRef.current += 1;
      try {
        connRef.current?.close();
      } catch {
        // Already gone.
      }
      try {
        peerRef.current?.destroy();
      } catch {
        // Already gone.
      }
    };
  }, []);

  /* ---------------- Host-side state transitions ---------------- */

  /** Host: publish state locally, persist scores, broadcast to the guest. */
  const publishState = useCallback(
    (next: OnlineGameState) => {
      updateGameState(next);
      onScoresChangeRef.current(next.scores);
      send({ type: "state", state: next });
    },
    [send, updateGameState],
  );

  /** Host: validate and apply a move for `player` (own click or guest intent). */
  const applyHostMove = useCallback(
    (index: number, player: Player) => {
      const state = gameStateRef.current;
      if (!state || state.status !== "playing") return;
      if (state.currentPlayer !== player) return;
      if (!isValidMove(state.board, index)) return;

      const board = makeMove(state.board, index, player);
      const winner = checkWinner(board);
      const isDraw = winner === null && checkDraw(board);
      let scores = state.scores;
      if (winner !== null || isDraw) {
        scores =
          winner === "X"
            ? { ...scores, x: scores.x + 1 }
            : winner === "O"
              ? { ...scores, o: scores.o + 1 }
              : { ...scores, draws: scores.draws + 1 };
      }
      publishState({
        ...state,
        board,
        scores,
        winner,
        winningLine: winner ? getWinningCombination(board) : null,
        status: winner ? "won" : isDraw ? "draw" : "playing",
        currentPlayer: winner || isDraw ? state.currentPlayer : switchPlayer(state.currentPlayer),
      });
    },
    [publishState],
  );

  /** Host: start a fresh round, scores kept, X (host) moves first. */
  const applyRematch = useCallback(() => {
    const state = gameStateRef.current;
    if (!state) return;
    publishState(freshOnlineState(state.scores, state.round + 1));
  }, [publishState]);

  /** Host: zero the scores, board untouched. */
  const applyResetScores = useCallback(() => {
    const state = gameStateRef.current;
    if (!state) return;
    publishState({ ...state, scores: { ...EMPTY_SCORES } });
  }, [publishState]);

  /* ---------------- Requests (rematch / reset scores) ---------------- */

  const applyAcceptedRequest = useCallback(
    (kind: OnlineRequestKind) => {
      // Only the host mutates state; the guest just waits for the broadcast.
      if (roleRef.current !== "host") return;
      if (kind === "rematch") applyRematch();
      else applyResetScores();
    },
    [applyRematch, applyResetScores],
  );

  const request = useCallback(
    (kind: OnlineRequestKind) => {
      if (phaseRef.current !== "connected") return;
      if (outgoingRef.current) return;
      if (incomingRef.current === kind) {
        // We both asked at the same time — that counts as agreement.
        updateIncoming(null);
        send({ type: kind === "rematch" ? "rematch-accept" : "reset-scores-accept" });
        applyAcceptedRequest(kind);
        return;
      }
      updateOutgoing(kind);
      send({ type: kind === "rematch" ? "rematch-request" : "reset-scores-request" });
    },
    [applyAcceptedRequest, send, updateIncoming, updateOutgoing],
  );

  const requestRematch = useCallback(() => request("rematch"), [request]);
  const requestResetScores = useCallback(() => request("reset-scores"), [request]);

  const respondToRequest = useCallback(
    (accept: boolean) => {
      const kind = incomingRef.current;
      if (!kind) return;
      updateIncoming(null);
      if (accept) {
        send({ type: kind === "rematch" ? "rematch-accept" : "reset-scores-accept" });
        applyAcceptedRequest(kind);
      } else {
        send({ type: kind === "rematch" ? "rematch-decline" : "reset-scores-decline" });
      }
    },
    [applyAcceptedRequest, send, updateIncoming],
  );

  const handleRequestMessage = useCallback(
    (kind: OnlineRequestKind, event: "request" | "accept" | "decline") => {
      if (event === "request") {
        if (outgoingRef.current === kind) {
          // Simultaneous requests = agreement.
          updateOutgoing(null);
          send({ type: kind === "rematch" ? "rematch-accept" : "reset-scores-accept" });
          applyAcceptedRequest(kind);
        } else if (!incomingRef.current) {
          updateIncoming(kind);
        }
      } else if (event === "accept") {
        if (outgoingRef.current === kind) updateOutgoing(null);
        applyAcceptedRequest(kind);
      } else {
        if (outgoingRef.current === kind) {
          updateOutgoing(null);
          showNotice(
            kind === "rematch"
              ? "Your friend declined the rematch."
              : "Your friend declined resetting the scores.",
            true,
          );
        }
      }
    },
    [applyAcceptedRequest, send, showNotice, updateIncoming, updateOutgoing],
  );

  /* ---------------- Disconnect handling ---------------- */

  /** The friend's connection is gone (close, ICE failure, or goodbye). */
  const handleFriendGone = useCallback(() => {
    const currentPhase = phaseRef.current;
    if (roleRef.current === "host") {
      if (currentPhase !== "connected") return;
      connRef.current = null;
      updateIncoming(null);
      updateOutgoing(null);
      setPendingCell(null);
      // Keep the room (and peer) open so the friend can rejoin with the code.
      updatePhase("friend-left");
    } else if (roleRef.current === "guest") {
      if (currentPhase === "connected") {
        teardown({ notice: "The host left the game." });
      } else if (currentPhase === "joining") {
        teardown({
          error:
            "Couldn't find that room — check the code and that your friend is still waiting.",
        });
      }
    }
  }, [teardown, updateIncoming, updateOutgoing, updatePhase]);

  /**
   * Wires close/ICE detection on a connection. ICE "disconnected" can be a
   * transient blip, so it gets a grace period; "failed"/"closed" and the
   * channel's own close event are final.
   */
  const watchConnection = useCallback(
    (conn: DataConnection, generation: number) => {
      let graceTimer: number | null = null;
      const gone = () => {
        if (generation !== generationRef.current) return;
        if (connRef.current !== conn) return;
        handleFriendGone();
      };
      conn.on("close", gone);
      conn.on("iceStateChanged", (state) => {
        if (state === "connected" || state === "completed") {
          if (graceTimer !== null) {
            window.clearTimeout(graceTimer);
            graceTimer = null;
          }
        } else if (state === "disconnected") {
          if (graceTimer === null) graceTimer = later(gone, ICE_GRACE_MS);
        } else if (state === "failed" || state === "closed") {
          gone();
        }
      });
    },
    [handleFriendGone, later],
  );

  /* ---------------- Message handling ---------------- */

  const handleMessage = useCallback(
    (data: unknown) => {
      const message = parseOnlineMessage(data);
      if (!message) return;
      const isHost = roleRef.current === "host";

      switch (message.type) {
        case "move":
          // Only the guest sends intents, and the guest is always O.
          if (isHost) applyHostMove(message.index, "O");
          break;
        case "state": {
          if (isHost) break; // Guests never send state.
          const previous = gameStateRef.current;
          updateGameState(message.state);
          onScoresChangeRef.current(message.state.scores);
          setPendingCell(null);
          // Clear my pending request once the broadcast shows it took effect.
          if (outgoingRef.current === "rematch" && previous && message.state.round !== previous.round) {
            updateOutgoing(null);
          }
          if (
            outgoingRef.current === "reset-scores" &&
            message.state.scores.x === 0 &&
            message.state.scores.o === 0 &&
            message.state.scores.draws === 0
          ) {
            updateOutgoing(null);
          }
          break;
        }
        case "rematch-request":
          handleRequestMessage("rematch", "request");
          break;
        case "rematch-accept":
          handleRequestMessage("rematch", "accept");
          break;
        case "rematch-decline":
          handleRequestMessage("rematch", "decline");
          break;
        case "reset-scores-request":
          handleRequestMessage("reset-scores", "request");
          break;
        case "reset-scores-accept":
          handleRequestMessage("reset-scores", "accept");
          break;
        case "reset-scores-decline":
          handleRequestMessage("reset-scores", "decline");
          break;
        case "reaction":
          addReaction(message.emoji, false);
          break;
        case "room-full":
          if (!isHost) {
            teardown({ error: "That room already has two players." });
          }
          break;
        case "leave":
          handleFriendGone();
          break;
      }
    },
    [
      addReaction,
      applyHostMove,
      handleFriendGone,
      handleRequestMessage,
      teardown,
      updateGameState,
      updateOutgoing,
    ],
  );

  /* ---------------- Creating a room (host) ---------------- */

  const createRoom = useCallback(() => {
    teardown();
    const generation = generationRef.current;
    roleRef.current = "host";
    setRole("host");
    setError(null);
    setNotice(null);
    updateGameState(freshOnlineState({ ...initialScoresRef.current }, 0));
    updatePhase("creating");

    void (async () => {
      let PeerConstructor: Awaited<ReturnType<typeof loadPeerConstructor>>;
      try {
        PeerConstructor = await loadPeerConstructor();
      } catch {
        if (generation === generationRef.current) {
          teardown({ error: "Online play couldn't load. Check your connection and try again." });
        }
        return;
      }
      if (generation !== generationRef.current) return;

      const attempt = (attemptsLeft: number) => {
        if (generation !== generationRef.current) return;
        const code = generateRoomCode();
        const peer = new PeerConstructor(peerIdForRoom(code));
        peerRef.current = peer;
        let settled = false;

        const createTimer = later(() => {
          if (generation === generationRef.current && phaseRef.current === "creating") {
            teardown({
              error: "Couldn't reach the matchmaking service. Check your internet and try again.",
            });
          }
        }, CREATE_TIMEOUT_MS);

        peer.on("open", () => {
          if (generation !== generationRef.current) return;
          settled = true;
          window.clearTimeout(createTimer);
          setRoomCode(code);
          updatePhase("waiting");
        });

        peer.on("connection", (conn) => {
          if (generation !== generationRef.current) return;
          if (connRef.current?.open) {
            // Room already has two players — politely turn extras away.
            conn.on("open", () => {
              try {
                void conn.send({ type: "room-full" } satisfies OnlineMessage);
              } catch {
                // Nothing to salvage.
              }
              later(() => conn.close(), 400);
            });
            return;
          }
          connRef.current = conn;
          watchConnection(conn, generation);
          conn.on("data", handleMessage);
          conn.on("open", () => {
            if (generation !== generationRef.current) return;
            updateIncoming(null);
            updateOutgoing(null);
            setPendingCell(null);
            setError(null);
            setNotice(null);
            updatePhase("connected");
            // Fresh round for the (re)joining friend; scores carry over.
            const state = gameStateRef.current;
            publishState(freshOnlineState(state?.scores ?? { ...EMPTY_SCORES }, (state?.round ?? 0) + 1));
          });
          conn.on("error", () => {
            if (generation === generationRef.current && connRef.current === conn) {
              handleFriendGone();
            }
          });
        });

        peer.on("disconnected", () => {
          // Lost the broker (not the friend). Re-register the same room code
          // so the friend can still join/rejoin; a live data channel is
          // unaffected by broker disconnects.
          if (generation !== generationRef.current) return;
          if (!peer.destroyed) peer.reconnect();
        });

        peer.on("error", (peerError) => {
          if (generation !== generationRef.current) return;
          if (peerError.type === "unavailable-id" && !settled) {
            // Code collision on the public broker — just roll a new code.
            window.clearTimeout(createTimer);
            peer.destroy();
            if (attemptsLeft > 1) {
              attempt(attemptsLeft - 1);
            } else {
              teardown({ error: "Couldn't create a room just now. Please try again." });
            }
            return;
          }
          if (phaseRef.current === "creating") {
            window.clearTimeout(createTimer);
            teardown({
              error: "Couldn't reach the matchmaking service. Check your internet and try again.",
            });
          }
          // While waiting/connected, broker errors are usually transient;
          // the disconnected handler reconnects. The data channel (if any)
          // keeps working peer-to-peer regardless.
        });
      };

      attempt(MAX_CODE_ATTEMPTS);
    })();
  }, [
    handleFriendGone,
    handleMessage,
    later,
    publishState,
    teardown,
    updateGameState,
    updateIncoming,
    updateOutgoing,
    updatePhase,
    watchConnection,
  ]);

  /* ---------------- Joining a room (guest) ---------------- */

  const joinRoom = useCallback(
    (code: string) => {
      teardown();
      const generation = generationRef.current;
      roleRef.current = "guest";
      setRole("guest");
      setRoomCode(code);
      setError(null);
      setNotice(null);
      updatePhase("joining");

      const joinFailed = () => {
        if (generation !== generationRef.current) return;
        teardown({
          error:
            "Couldn't find that room — check the code and that your friend is still waiting.",
        });
      };

      void (async () => {
        let PeerConstructor: Awaited<ReturnType<typeof loadPeerConstructor>>;
        try {
          PeerConstructor = await loadPeerConstructor();
        } catch {
          if (generation === generationRef.current) {
            teardown({ error: "Online play couldn't load. Check your connection and try again." });
          }
          return;
        }
        if (generation !== generationRef.current) return;

        const peer = new PeerConstructor();
        peerRef.current = peer;

        const joinTimer = later(() => {
          if (phaseRef.current === "joining") joinFailed();
        }, JOIN_TIMEOUT_MS);

        peer.on("open", () => {
          if (generation !== generationRef.current) return;
          const conn = peer.connect(peerIdForRoom(code), { reliable: true });
          connRef.current = conn;
          watchConnection(conn, generation);
          conn.on("data", handleMessage);
          conn.on("open", () => {
            if (generation !== generationRef.current) return;
            window.clearTimeout(joinTimer);
            setError(null);
            setNotice(null);
            updatePhase("connected");
            // The host sends the authoritative state immediately on connect.
          });
          conn.on("error", () => {
            if (generation !== generationRef.current) return;
            if (phaseRef.current === "joining") {
              window.clearTimeout(joinTimer);
              joinFailed();
            } else if (connRef.current === conn) {
              handleFriendGone();
            }
          });
        });

        peer.on("disconnected", () => {
          if (generation !== generationRef.current) return;
          if (!peer.destroyed) peer.reconnect();
        });

        peer.on("error", (peerError) => {
          if (generation !== generationRef.current) return;
          if (phaseRef.current !== "joining") return;
          window.clearTimeout(joinTimer);
          if (peerError.type === "peer-unavailable") {
            joinFailed();
          } else {
            teardown({
              error: "Couldn't reach the matchmaking service. Check your internet and try again.",
            });
          }
        });
      })();
    },
    [handleFriendGone, handleMessage, later, teardown, updatePhase, watchConnection],
  );

  /* ---------------- Playing ---------------- */

  const placeMark = useCallback(
    (index: number) => {
      if (phaseRef.current !== "connected") return;
      const state = gameStateRef.current;
      if (!state || state.status !== "playing") return;

      if (roleRef.current === "host") {
        applyHostMove(index, "X");
        return;
      }
      // Guest: send an intent; the host validates and broadcasts the result.
      if (state.currentPlayer !== "O" || !isValidMove(state.board, index)) return;
      setPendingCell(index);
      send({ type: "move", index });
      later(() => {
        setPendingCell((current) => (current === index ? null : current));
      }, PENDING_MOVE_TIMEOUT_MS);
    },
    [applyHostMove, later, send],
  );

  const sendReaction = useCallback(
    (emoji: string) => {
      if (phaseRef.current !== "connected") return;
      send({ type: "reaction", emoji });
      addReaction(emoji, true);
    },
    [addReaction, send],
  );

  const clearNotice = useCallback(() => setNotice(null), []);

  return {
    phase,
    role,
    myMark: role === "host" ? "X" : role === "guest" ? "O" : null,
    roomCode,
    gameState,
    error,
    notice,
    pendingCell,
    incomingRequest,
    outgoingRequest,
    reactions,
    createRoom,
    joinRoom,
    leave,
    placeMark,
    requestRematch,
    requestResetScores,
    respondToRequest,
    sendReaction,
    clearNotice,
  };
}
