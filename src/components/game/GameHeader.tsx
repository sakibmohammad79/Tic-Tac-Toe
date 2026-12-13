"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "next-themes";
import { CircleHelp, Moon, Settings, Sun, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface GameHeaderProps {
  onHowToPlay: () => void;
  onResetScores: () => void;
}

/** Mini 3x3 logo mark with X and O. */
function Logo() {
  return (
    <span className="grid h-11 w-11 shrink-0 grid-cols-3 gap-[3px] rounded-2xl border bg-card/70 p-[7px] shadow-lg shadow-primary/10 backdrop-blur" aria-hidden="true">
      <span className="rounded-[3px] bg-player-x" />
      <span className="rounded-[3px] bg-foreground/15" />
      <span className="rounded-full border-[3px] border-player-o" />
      <span className="rounded-[3px] bg-foreground/15" />
      <span className="rounded-[3px] bg-primary" />
      <span className="rounded-[3px] bg-foreground/15" />
      <span className="rounded-full border-[3px] border-player-o" />
      <span className="rounded-[3px] bg-foreground/15" />
      <span className="rounded-[3px] bg-player-x" />
    </span>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  // False during SSR/first paint, true after hydration (avoids icon mismatch).
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const isDark = resolvedTheme !== "light";
  return (
    <Button
      variant="outline"
      size="icon"
      aria-label={mounted && isDark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="rounded-xl"
    >
      {mounted && !isDark ? (
        <Moon aria-hidden="true" />
      ) : (
        <Sun aria-hidden="true" />
      )}
    </Button>
  );
}

export function GameHeader({ onHowToPlay, onResetScores }: GameHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close the settings menu on outside click or Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  return (
    <header className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <Logo />
        <div>
          <h1 className="font-display text-2xl font-bold leading-none tracking-tight sm:text-3xl">
            Tic Tac{" "}
            <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Toe
            </span>
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Two players, the AI, or a friend online
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <ThemeToggle />
        <div className="relative" ref={menuRef}>
          <Button
            variant="outline"
            size="icon"
            aria-label="Settings"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="rounded-xl"
          >
            <Settings aria-hidden="true" />
          </Button>
          <AnimatePresence>
            {menuOpen ? (
              <motion.div
                role="menu"
                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                transition={{ duration: 0.16, ease: "easeOut" }}
                className="absolute right-0 z-40 mt-2 w-56 origin-top-right rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-2xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => {
                    setMenuOpen(false);
                    onHowToPlay();
                  }}
                >
                  <CircleHelp className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  How to play
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => {
                    setMenuOpen(false);
                    onResetScores();
                  }}
                >
                  <Trash2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  Reset scores
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
