"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, DoorClosed, Hourglass, LogOut, Wifi, WifiOff, X } from "lucide-react";
import type { FloatingReaction } from "@/hooks/useOnlineGame";
import { REACTION_EMOJIS, type OnlineRequestKind } from "@/lib/online";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** Slim bar above the board while in a room: code, connection, leave. */
export function OnlineSessionBar({
  roomCode,
  connected,
  onLeave,
}: {
  roomCode: string | null;
  connected: boolean;
  onLeave: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border bg-background/40 px-4 py-2.5">
      <p className="flex min-w-0 items-center gap-2 text-sm font-medium">
        {connected ? (
          <Wifi className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
        ) : (
          <WifiOff className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        <span className="truncate">
          {connected ? "Connected" : "Friend disconnected"}
          {roomCode ? (
            <>
              {" · Room "}
              <span className="font-display font-bold tracking-widest">{roomCode}</span>
            </>
          ) : null}
        </span>
      </p>
      <Button
        variant="ghost"
        size="sm"
        onClick={onLeave}
        data-testid="leave-room-button"
        className="shrink-0 text-muted-foreground hover:text-destructive"
      >
        <LogOut aria-hidden="true" />
        Leave room
      </Button>
    </div>
  );
}

const REQUEST_TEXT: Record<OnlineRequestKind, { incoming: string; outgoing: string }> = {
  rematch: {
    incoming: "Your friend wants a rematch.",
    outgoing: "Rematch requested — waiting for your friend…",
  },
  "reset-scores": {
    incoming: "Your friend wants to reset the scores.",
    outgoing: "Score reset requested — waiting for your friend…",
  },
};

/**
 * Inline agreement banner: rematch and score reset need both players, so
 * requests appear here with Accept / Decline instead of a blocking modal.
 */
export function OnlineRequestBanner({
  incoming,
  outgoing,
  onRespond,
}: {
  incoming: OnlineRequestKind | null;
  outgoing: OnlineRequestKind | null;
  onRespond: (accept: boolean) => void;
}) {
  return (
    <AnimatePresence initial={false}>
      {incoming ? (
        <motion.div
          key={`incoming-${incoming}`}
          initial={{ opacity: 0, height: 0, y: -6 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0, y: -6 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="overflow-hidden"
          role="alert"
        >
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-primary/40 bg-primary/10 px-4 py-3 sm:flex-row">
            <p className="font-display text-sm font-bold sm:text-base">
              {REQUEST_TEXT[incoming].incoming}
            </p>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => onRespond(true)} data-testid="request-accept-button">
                <Check aria-hidden="true" />
                Accept
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onRespond(false)}
                data-testid="request-decline-button"
              >
                <X aria-hidden="true" />
                Decline
              </Button>
            </div>
          </div>
        </motion.div>
      ) : outgoing ? (
        <motion.div
          key={`outgoing-${outgoing}`}
          initial={{ opacity: 0, height: 0, y: -6 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0, y: -6 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="overflow-hidden"
          role="status"
        >
          <p className="flex items-center justify-center gap-2 rounded-2xl border bg-background/40 px-4 py-3 text-center text-sm font-medium text-muted-foreground">
            <Hourglass className="h-4 w-4 animate-pulse" aria-hidden="true" />
            {REQUEST_TEXT[outgoing].outgoing}
          </p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Host view after the guest disconnects: wait for a rejoin, or leave. */
export function FriendLeftBanner({
  roomCode,
  waiting,
  onWait,
  onLeave,
}: {
  roomCode: string | null;
  /** True once the host chose to wait (banner collapses to a slim note). */
  waiting: boolean;
  onWait: () => void;
  onLeave: () => void;
}) {
  if (waiting) {
    return (
      <p
        role="status"
        className="flex items-center justify-center gap-2 rounded-2xl border bg-background/40 px-4 py-3 text-center text-sm font-medium text-muted-foreground"
      >
        <Hourglass className="h-4 w-4 animate-pulse" aria-hidden="true" />
        Waiting for your friend to rejoin
        {roomCode ? (
          <>
            {" with code "}
            <span className="font-display font-bold tracking-widest text-foreground">
              {roomCode}
            </span>
          </>
        ) : null}
        …
      </p>
    );
  }
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 sm:flex-row"
    >
      <p className="flex items-center gap-2 font-display text-sm font-bold sm:text-base">
        <DoorClosed className="h-5 w-5 text-amber-500" aria-hidden="true" />
        Your friend left the game.
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={onWait} data-testid="wait-rejoin-button">
          Wait for them to rejoin
        </Button>
        <Button size="sm" variant="outline" onClick={onLeave} data-testid="leave-room-button-2">
          Leave room
        </Button>
      </div>
    </div>
  );
}

/** Transient notice (e.g. a declined request) above the board. */
export function OnlineNotice({ notice }: { notice: string | null }) {
  return (
    <AnimatePresence initial={false}>
      {notice ? (
        <motion.p
          key={notice}
          role="status"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="overflow-hidden rounded-2xl border bg-background/40 px-4 py-2.5 text-center text-sm font-medium text-muted-foreground"
        >
          {notice}
        </motion.p>
      ) : null}
    </AnimatePresence>
  );
}

/** Quick emoji reactions, sent over the data channel. */
export function ReactionBar({ onReact }: { onReact: (emoji: string) => void }) {
  return (
    <div className="flex items-center justify-center gap-1.5" aria-label="Send a reaction">
      {REACTION_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onReact(emoji)}
          aria-label={`Send ${emoji} reaction`}
          className="flex h-10 w-10 items-center justify-center rounded-full border bg-background/40 text-lg outline-none transition-transform duration-150 hover:scale-110 hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}

/** Reactions floating up over the board card, mine on the left, friend's right. */
export function FloatingReactions({ reactions }: { reactions: FloatingReaction[] }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-hidden="true">
      <AnimatePresence>
        {reactions.map((reaction, index) => (
          <motion.span
            key={reaction.id}
            initial={{ opacity: 0, y: 0, scale: 0.6 }}
            animate={{ opacity: [0, 1, 1, 0], y: -180, scale: 1.15, x: reaction.mine ? -14 : 14 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2, ease: "easeOut" }}
            style={{
              left: reaction.mine ? `${14 + (index % 3) * 5}%` : undefined,
              right: reaction.mine ? undefined : `${14 + (index % 3) * 5}%`,
              bottom: "18%",
            }}
            className={cn("absolute text-4xl drop-shadow-lg")}
          >
            {reaction.emoji}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}
