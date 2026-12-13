# Tic Tac Toe

A polished, production-quality Tic Tac Toe web app — play two-player on one
device, challenge an AI opponent on three difficulty levels, or play a friend
online from anywhere with a room code. Dark gaming theme by default (light
theme available), smooth animations, score tracking, and everything saved in
your browser. No backend and no accounts — online play connects browser to
browser.

## How to run

Requires Node.js 20+ and [pnpm](https://pnpm.io).

```bash
pnpm install
pnpm dev
```

Then open <http://localhost:3000>.

Other scripts:

```bash
pnpm build      # production build
pnpm start      # run the production build
pnpm lint       # ESLint
pnpm typecheck  # TypeScript (strict, no `any`)
pnpm test:ai    # verifies game logic + proves the Hard AI cannot lose
```

## How to play

Get three of your marks in a row — across, down, or diagonally. **X always
moves first.**

- **Player vs Player** — two people share the device, alternating as X and O.
- **Player vs Computer** — you play X against the AI's O.
- **Play Online** — play a friend over the internet (see below).

The active player's card glows, the winning line is struck through, and scores
are tracked separately for each mode. **New Game** / **Restart Round** clear
the board and keep scores; **Reset Scores** clears all scoreboards after a
confirmation. Scores, selected mode, difficulty, and theme are restored on
reload from `localStorage`.

## Online play

No account, no server to run — it works with `pnpm dev` or any static hosting,
as long as both players can open the same page URL.

1. One player opens **Play Online → Create a room** and gets a 6-character
   room code (e.g. `K7QX2M`). Send your friend the code, or use **Copy invite
   link** and send the link — it opens the game with the join panel ready.
2. The friend opens **Play Online → Join a room**, enters the code, and the
   game starts. The **host plays X and moves first**; the guest plays O.
3. After a round, either player can hit **Play Again** (or New Game /
   Restart) to request a rematch — the other player accepts or declines
   inline. The host is X and starts every round. Resetting the online scores
   works the same way: both players must agree.
4. If your friend disconnects, the host's room stays open — they can rejoin
   with the same code and the scores carry over. If the host leaves, the
   guest returns to the lobby. Quick emoji reactions (👍 😄 🎉 😮) are under
   the board while you play.

Online scores are saved in each player's browser like the other modes; the
host's saved online scores seed each session and both browsers then save the
shared scoreboard.

**How it works:** [PeerJS](https://peerjs.com) sets up a WebRTC data channel
between the two browsers, introduced via the free PeerJS cloud broker. The
host is the source of truth — the guest sends move intents, the host validates
them with the normal game rules and broadcasts the full game state after every
change, so both boards always match.

**Honest limitations:** both players need internet access. It works best on
home networks; strict corporate/school networks or some mobile carriers can
block peer-to-peer connections, in which case joining may fail — try a
different network (e.g. home Wi-Fi) if that happens.

### AI difficulty

| Level  | Behaviour                                                                 |
| ------ | ------------------------------------------------------------------------- |
| Easy   | Plays a random valid move.                                                |
| Medium | Takes immediate wins, blocks your immediate wins, otherwise plays centre/corner strategy — but occasionally makes a random mistake, so it can be beaten. |
| Hard   | Full **Minimax** search with depth-based scoring (fastest win, slowest loss). It plays perfectly and **cannot be beaten** — a draw is the best possible result. |

`pnpm test:ai` proves the Hard claim by exhaustively enumerating every
possible human move sequence against the AI and asserting zero human wins.

## Tech stack

- **Next.js** (App Router) + **React** + **TypeScript** (strict)
- **Tailwind CSS v4** with shadcn/ui-style components (button, card, badge,
  separator, dialog, alert-dialog) built on Radix primitives
- **Framer Motion** (`motion` package) for mark draw-in animations, the
  winning-line strike-through, score transitions and the confetti burst;
  respects `prefers-reduced-motion`
- **Lucide** icons, **next-themes** for the persisted dark/light toggle
- **PeerJS** (WebRTC data channel) for online play — dynamically imported on
  the client only, so server rendering never touches it
- State via React hooks (`useReducer` for the game state machine)

## Project structure

```
src/
  app/
    layout.tsx          Root layout, fonts (Inter + Space Grotesk), theme
    page.tsx            Renders the game
    globals.css         Design tokens (dark navy / electric blue / purple)
  components/
    game/
      TicTacToeApp.tsx  Page composition, dialogs, background decor
      GameHeader.tsx    Logo, theme toggle, settings menu
      GameModeSelector.tsx
      PlayerCard.tsx    Active-player glow cards
      GameStatus.tsx    "Your Turn" / "AI is Thinking..." / result text
      GameBoard.tsx     3x3 grid + winning-line overlay
      GameCell.tsx      Accessible cell button with hover ghost preview
      Mark.tsx          Animated SVG X / O
      ScoreBoard.tsx    Animated score tiles
      DifficultySelector.tsx
      GameControls.tsx  New Game / Restart Round / Reset Scores
      GameResult.tsx    Result banner + confetti celebration
      OnlineLobby.tsx   Create/join room, code + invite link, waiting state
      OnlinePanels.tsx  Session bar, rematch/reset banners, reactions
    ui/                 shadcn/ui components
    theme-provider.tsx
  hooks/
    useTicTacToe.ts     Game state machine (reducer), AI turn effect, persistence
    useOnlineGame.ts    Online session state machine (host-authoritative sync)
  lib/
    game-logic.ts       Pure rules: winner/draw/valid-move checks, all 8 lines
    ai-engine.ts        Easy/Medium/Hard AI, Minimax, board evaluation
    online.ts           Room codes, wire protocol types + message validation
    constants.ts        Labels, delays, storage key
    storage.ts          Safe localStorage load/save with validation
    utils.ts            cn() class helper
  types/
    game.ts             Shared types
scripts/
  verify-ai.ts          Logic + AI verification (pnpm test:ai)
```

Game logic and AI are pure functions with no React dependency, so they are
easy to read, reuse, and test. The hook is the only place state changes, and
scores update inside the same reducer transition that ends a round — so a
score can never increment twice, even with rapid clicking.
