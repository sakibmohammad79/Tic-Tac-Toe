"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Copy,
  DoorOpen,
  KeyRound,
  Link2,
  Loader2,
  TriangleAlert,
  X,
} from "lucide-react";
import type { OnlinePhase } from "@/hooks/useOnlineGame";
import {
  inviteLinkForRoom,
  isValidRoomCode,
  normalizeRoomCode,
  ROOM_CODE_LENGTH,
} from "@/lib/online";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface OnlineLobbyProps {
  phase: OnlinePhase;
  roomCode: string | null;
  error: string | null;
  notice: string | null;
  /** Room code from an invite link (?room=CODE), if the page was opened with one. */
  inviteCode: string | null;
  onCreate: () => void;
  onJoin: (code: string) => void;
  onCancel: () => void;
  onClearNotice: () => void;
}

/** Clipboard with a fallback for non-secure contexts (e.g. LAN http). */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

function WaitingDots() {
  return (
    <span className="ml-1 inline-flex items-end gap-1" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-primary"
          animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </span>
  );
}

function CopyButton({
  label,
  copiedLabel,
  copied,
  onCopy,
  testId,
  variant = "outline",
}: {
  label: string;
  copiedLabel: string;
  copied: boolean;
  onCopy: () => void;
  testId: string;
  variant?: "default" | "outline";
}) {
  return (
    <Button variant={variant} onClick={onCopy} data-testid={testId} className="h-11 flex-1">
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {copied ? copiedLabel : label}
    </Button>
  );
}

/**
 * The online lobby: create a room (get a code + invite link) or join a
 * friend's room with their code. Also covers the creating / waiting /
 * joining states while a connection is being set up.
 */
export function OnlineLobby({
  phase,
  roomCode,
  error,
  notice,
  inviteCode,
  onCreate,
  onJoin,
  onCancel,
  onClearNotice,
}: OnlineLobbyProps) {
  const [tab, setTab] = useState<"create" | "join">(inviteCode ? "join" : "create");
  const [joinInput, setJoinInput] = useState(inviteCode ?? "");
  const [copied, setCopied] = useState<"code" | "link" | null>(null);

  // Arriving via an invite link: jump straight to the join panel, prefilled.
  // (Render-phase state adjustment, per React docs, instead of an effect.)
  const [lastInviteCode, setLastInviteCode] = useState(inviteCode);
  if (inviteCode !== lastInviteCode) {
    setLastInviteCode(inviteCode);
    if (inviteCode) {
      setTab("join");
      setJoinInput(inviteCode);
    }
  }

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2_000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopy = async (kind: "code" | "link") => {
    if (!roomCode) return;
    const text = kind === "code" ? roomCode : inviteLinkForRoom(roomCode);
    if (await copyText(text)) setCopied(kind);
  };

  return (
    <div className="flex flex-col gap-4">
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p
            key="error"
            role="alert"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="flex items-start gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium"
          >
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
            {error}
          </motion.p>
        ) : null}
        {notice && !error ? (
          <motion.p
            key="notice"
            role="status"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="flex items-start gap-2 rounded-2xl border bg-background/40 px-4 py-3 text-sm font-medium"
          >
            <span className="flex-1">{notice}</span>
            <button
              type="button"
              onClick={onClearNotice}
              aria-label="Dismiss"
              className="rounded-md p-0.5 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </motion.p>
        ) : null}
      </AnimatePresence>

      {phase === "creating" ? (
        <div className="flex flex-col items-center gap-4 py-10 text-center" aria-busy="true">
          <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
          <p className="font-display text-lg font-bold">Creating your room…</p>
          <Button variant="ghost" onClick={onCancel} data-testid="cancel-button">
            Cancel
          </Button>
        </div>
      ) : phase === "joining" ? (
        <div className="flex flex-col items-center gap-4 py-10 text-center" aria-busy="true">
          <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
          <p className="font-display text-lg font-bold">
            Joining room <span className="tracking-widest">{roomCode}</span>…
          </p>
          <p className="text-sm text-muted-foreground">Connecting directly to your friend.</p>
          <Button variant="ghost" onClick={onCancel} data-testid="cancel-button">
            Cancel
          </Button>
        </div>
      ) : phase === "waiting" && roomCode ? (
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <p className="text-sm font-medium text-muted-foreground">
            Share this code with your friend — you play X and move first.
          </p>
          <p
            data-testid="room-code"
            className="rounded-2xl border border-primary/30 bg-primary/10 px-6 py-3 font-display text-4xl font-bold tracking-[0.3em] text-primary sm:text-5xl"
          >
            {roomCode}
          </p>
          <div className="flex w-full max-w-sm gap-2.5">
            <CopyButton
              label="Copy code"
              copiedLabel="Code copied!"
              copied={copied === "code"}
              onCopy={() => void handleCopy("code")}
              testId="copy-code-button"
            />
            <CopyButton
              label="Copy invite link"
              copiedLabel="Link copied!"
              copied={copied === "link"}
              onCopy={() => void handleCopy("link")}
              testId="copy-invite-button"
              variant="default"
            />
          </div>
          <p className="flex items-center font-display text-base font-semibold" aria-live="polite">
            Waiting for your friend to join
            <WaitingDots />
          </p>
          <Button variant="ghost" onClick={onCancel} data-testid="cancel-button">
            Cancel
          </Button>
        </div>
      ) : (
        <>
          <div
            role="tablist"
            aria-label="Create or join a room"
            className="grid grid-cols-2 gap-1 rounded-2xl border bg-background/40 p-1"
          >
            {(
              [
                { value: "create", label: "Create a room", icon: DoorOpen },
                { value: "join", label: "Join a room", icon: KeyRound },
              ] as const
            ).map(({ value, label, icon: Icon }) => {
              const selected = tab === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setTab(value)}
                  className={cn(
                    "relative flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring",
                    selected ? "text-white" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {selected ? (
                    <motion.span
                      layoutId="lobby-tab-pill"
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/30"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  ) : null}
                  <Icon className="relative z-10 h-4 w-4" aria-hidden="true" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>

          {tab === "create" ? (
            <div className="flex flex-col items-center gap-4 py-4 text-center">
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                Create a room and send your friend the code or invite link.
                You play <strong className="text-player-x">X</strong> and move first —
                no account needed, the game connects browser to browser.
              </p>
              <Button onClick={onCreate} data-testid="create-room-button" className="h-12 px-8">
                <DoorOpen aria-hidden="true" />
                Create a room
              </Button>
            </div>
          ) : (
            <form
              className="flex flex-col items-center gap-4 py-4 text-center"
              onSubmit={(event) => {
                event.preventDefault();
                if (isValidRoomCode(joinInput)) onJoin(joinInput);
              }}
            >
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                Enter the {ROOM_CODE_LENGTH}-character code your friend sent you.
                You play <strong className="text-player-o">O</strong>.
              </p>
              <input
                data-testid="join-code-input"
                value={joinInput}
                onChange={(event) => setJoinInput(normalizeRoomCode(event.target.value))}
                placeholder="ABC123"
                aria-label="Room code"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className="h-14 w-56 rounded-2xl border bg-background/40 text-center font-display text-2xl font-bold uppercase tracking-[0.35em] outline-none transition-colors placeholder:text-muted-foreground/40 focus:border-primary/60 focus:ring-2 focus:ring-ring"
              />
              <Button
                type="submit"
                data-testid="join-room-button"
                disabled={!isValidRoomCode(joinInput)}
                className="h-12 px-8"
              >
                <Link2 aria-hidden="true" />
                Join room
              </Button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
