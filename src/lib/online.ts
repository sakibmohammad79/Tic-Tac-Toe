import type { Board, Player, RoundStatus, Scores } from "@/types/game";

/**
 * Online play plumbing: room codes, the wire protocol and message validation.
 *
 * Transport is PeerJS (WebRTC data channel, introduced via the free PeerJS
 * cloud broker) — no backend, no accounts, no API keys. The host is the
 * source of truth: the guest sends move *intents*, the host validates them
 * with the normal game rules and broadcasts the full authoritative state
 * after every change. That keeps both boards identical by construction.
 */

/** Who you are in an online room. The host is always X and moves first. */
export type OnlineRole = "host" | "guest";

/** The authoritative game snapshot the host broadcasts after every change. */
export interface OnlineGameState {
  board: Board;
  currentPlayer: Player;
  status: RoundStatus;
  winner: Player | null;
  winningLine: readonly [number, number, number] | null;
  scores: Scores;
  /** Increments each round; lets the UI key animations per round. */
  round: number;
}

/** Something one player asks the other to agree to. */
export type OnlineRequestKind = "rematch" | "reset-scores";

/** Every message that can travel over the data channel. */
export type OnlineMessage =
  /** Guest → host: "I want to play this cell" (host validates). */
  | { type: "move"; index: number }
  /** Host → guest: full authoritative state. */
  | { type: "state"; state: OnlineGameState }
  | { type: "rematch-request" }
  | { type: "rematch-accept" }
  | { type: "rematch-decline" }
  | { type: "reset-scores-request" }
  | { type: "reset-scores-accept" }
  | { type: "reset-scores-decline" }
  /** Quick emoji reaction, shown as a floating animation on both sides. */
  | { type: "reaction"; emoji: string }
  /** Host → extra joiner: the room already has two players. */
  | { type: "room-full" }
  /** Graceful goodbye, so the other side doesn't wait for a timeout. */
  | { type: "leave" };

/** Emojis allowed as reactions (also the validation allow-list). */
export const REACTION_EMOJIS = ["👍", "😄", "🎉", "😮"] as const;

/**
 * Room codes use an unambiguous alphabet — no 0/O, 1/I/L — so a code read
 * aloud or typed from a screenshot can't go wrong.
 */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 6;

/** A fresh random room code, e.g. "K7QX2M". */
export function generateRoomCode(): string {
  const values = new Uint32Array(ROOM_CODE_LENGTH);
  crypto.getRandomValues(values);
  return Array.from(values, (value) => CODE_ALPHABET[value % CODE_ALPHABET.length]).join("");
}

/**
 * Forgiving cleanup of typed/pasted codes: uppercase, drop spaces, dashes
 * and anything else that isn't a code character.
 */
export function normalizeRoomCode(input: string): string {
  return input
    .toUpperCase()
    .split("")
    .filter((char) => CODE_ALPHABET.includes(char))
    .join("")
    .slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(code: string): boolean {
  return code.length === ROOM_CODE_LENGTH && normalizeRoomCode(code) === code;
}

/**
 * PeerJS IDs live on a public broker shared by every PeerJS app, so the
 * room code is namespaced to avoid collisions with strangers' peers.
 */
export function peerIdForRoom(code: string): string {
  return `md-ttt-${code.toLowerCase()}`;
}

/** Invite link for a room, based on wherever the app is currently hosted. */
export function inviteLinkForRoom(code: string): string {
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("room", code);
  return url.toString();
}

/** Reads ?room=CODE from the current URL (invite links). Null when absent. */
export function roomCodeFromUrl(): string | null {
  const raw = new URLSearchParams(window.location.search).get("room");
  if (!raw) return null;
  const code = normalizeRoomCode(raw);
  return isValidRoomCode(code) ? code : null;
}

/**
 * PeerJS touches `window` as soon as it loads, so it is imported lazily on
 * the client only — server rendering and the production build never see it.
 */
export async function loadPeerConstructor() {
  const { Peer } = await import("peerjs");
  return Peer;
}

/* ------------------------------------------------------------------ */
/* Defensive validation of incoming messages.                          */
/* The other end of the channel is a stranger's browser as far as we   */
/* know, so nothing is applied until its shape has been checked.       */
/* ------------------------------------------------------------------ */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPlayer(value: unknown): value is Player {
  return value === "X" || value === "O";
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function parseScores(value: unknown): Scores | null {
  if (!isRecord(value)) return null;
  if (!isCount(value.x) || !isCount(value.o) || !isCount(value.draws)) return null;
  return { x: Math.floor(value.x), o: Math.floor(value.o), draws: Math.floor(value.draws) };
}

function parseBoard(value: unknown): Board | null {
  if (!Array.isArray(value) || value.length !== 9) return null;
  const board: Board = [];
  for (const cell of value) {
    if (cell !== null && !isPlayer(cell)) return null;
    board.push(cell);
  }
  return board;
}

function parseWinningLine(
  value: unknown,
): readonly [number, number, number] | null | undefined {
  if (value === null) return null;
  if (!Array.isArray(value) || value.length !== 3) return undefined;
  const [a, b, c] = value;
  const valid = [a, b, c].every(
    (index) => Number.isInteger(index) && (index as number) >= 0 && (index as number) < 9,
  );
  return valid ? [a as number, b as number, c as number] : undefined;
}

function parseGameState(value: unknown): OnlineGameState | null {
  if (!isRecord(value)) return null;
  const board = parseBoard(value.board);
  const scores = parseScores(value.scores);
  const winningLine = parseWinningLine(value.winningLine);
  if (!board || !scores || winningLine === undefined) return null;
  if (!isPlayer(value.currentPlayer)) return null;
  if (value.status !== "playing" && value.status !== "won" && value.status !== "draw") {
    return null;
  }
  if (value.winner !== null && !isPlayer(value.winner)) return null;
  if (!isCount(value.round)) return null;
  return {
    board,
    currentPlayer: value.currentPlayer,
    status: value.status,
    winner: value.winner,
    winningLine,
    scores,
    round: Math.floor(value.round),
  };
}

const SIMPLE_MESSAGE_TYPES = new Set([
  "rematch-request",
  "rematch-accept",
  "rematch-decline",
  "reset-scores-request",
  "reset-scores-accept",
  "reset-scores-decline",
  "room-full",
  "leave",
]);

/** Validates an unknown payload from the data channel. Null = ignore it. */
export function parseOnlineMessage(data: unknown): OnlineMessage | null {
  if (!isRecord(data) || typeof data.type !== "string") return null;

  if (SIMPLE_MESSAGE_TYPES.has(data.type)) {
    return { type: data.type } as OnlineMessage;
  }
  switch (data.type) {
    case "move":
      return Number.isInteger(data.index) &&
        (data.index as number) >= 0 &&
        (data.index as number) < 9
        ? { type: "move", index: data.index as number }
        : null;
    case "state": {
      const state = parseGameState(data.state);
      return state ? { type: "state", state } : null;
    }
    case "reaction":
      return typeof data.emoji === "string" &&
        (REACTION_EMOJIS as readonly string[]).includes(data.emoji)
        ? { type: "reaction", emoji: data.emoji }
        : null;
    default:
      return null;
  }
}
