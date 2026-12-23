# CLASH OF HANDS
### *Outsmart. Outplay. Dominate.*

![Version](https://img.shields.io/badge/version-1.0-00e5ff?style=flat-square)
![Tech](https://img.shields.io/badge/stack-HTML5%20%7C%20CSS3%20%7C%20Vanilla%20JS-a855f7?style=flat-square)
![Hosting](https://img.shields.io/badge/deploy-GitHub%20Pages%20Ready-3b82f6?style=flat-square)

---

## Project Introduction

**CLASH OF HANDS** is a futuristic, arcade-style browser Rock Paper Scissors game built purely with **HTML5**, **CSS3**, **Vanilla JavaScript**, the native **Web Audio API**, and browser **`localStorage`**.

Designed to feel like a polished indie arcade cabinet rather than a basic web demo, it combines adaptive AI opponents, four distinct game modes, a meme reaction engine, procedural sound effects, synthwave background music, career statistics, and unlockable achievements — all running **100% client-side** with zero frameworks, zero external APIs, and zero backend dependencies.

---

## Game Objectives

- **Outsmart** three distinct AI rivals whose difficulty scales from chaotic rookie randomness to analytical pattern prediction.
- **Outplay** opponents across four modes: *Classic Battle*, *Endless Survival*, *Time Attack*, and *Challenge Mode*.
- **Dominate** the Arena to set personal bests, complete progressive trials, raise your win rate, and unlock all **8 career achievements**.

---

## Features

- **Premium Futuristic Arcade UI** — Dark obsidian theme with neon purple, electric blue, and cyan highlights, custom inline SVG logo & hand icons, original local portraits and arena wallpaper, glowing hover/press states, and floating neon particles.
- **Complete Core Gameplay** — Best-of-5 match engine, animated `3 → 2 → 1 → FIGHT!` countdown, duplicate-move lockouts, pause/resume timer control, clean restarts, and full draw handling.
- **3 Adaptive AI Personalities** — Distinct difficulty levels using strictly in-memory completed-round history (no peeking at your current choice).
- **4 Selectable Game Modes** — Classic Battle, Endless Survival, 60-second Time Attack, and progressive Challenge Mode.
- **Meme Reaction Engine** — Character-specific dialogue pools across 8 match/round triggers with non-repeating consecutive picks and 6 CSS reaction animations.
- **Offline Audio Engine** — Procedural Web Audio API synthesizer for 7 meme SFX plus a looping synthwave soundtrack, with optional local audio file overrides (`assets/sounds/`).
- **Persistent Career Dashboard** — Local leaderboard metrics, rival head-to-head records, recent match history (last 10), achievement progress bars, and toast notifications.
- **Responsive & Accessible** — Layouts verified across `360px` to `1920px+` breakpoints, keyboard navigation (`Escape`, `Enter`, `Space`), visible focus outlines, `prefers-reduced-motion` support, and automatic animation/BGM pause on hidden tabs.

---

## Game Modes

| Mode | Rules | Goal / End Condition | Persistence |
| --- | --- | --- | --- |
| **Classic Battle** | Best of 5 (first to 3 wins, max 5 rounds; draws count as completed rounds) | Highest score after 5 rounds or first to 3 wins | Recorded in Career Stats & Rival H2H |
| **Endless Survival** | Win = `+1` streak; Draw awards 0 and continues run | Ends on the very first round loss | Best Survival Streak saved locally |
| **Time Attack** | 60-second countdown; Win = `+2 pts`, Draw = `+1 pt`, Loss = `0 pts` | Stops accepting moves when timer reaches `0s` | Best Time Attack Score saved locally |
| **Challenge Mode** | 5 progressive skill trials with real completion tracking & badges | Clear objective to earn badge & unlock next trials | Completion & best progress saved locally |

### Challenge Mode Trials
1. **Hot Hand** — Win 3 consecutive rounds *(Badge: `STREAK SPARK`)*
2. **Paper & Blade** — Win a Best-of-5 match without selecting Rock *(Badge: `NO-ROCK TACTICIAN`)*
3. **Sigma Slayer** — Defeat `SIGMA BOT` *(unlocks after Hot Hand · Badge: `GRANDMASTER BREAKER`)*
4. **Unstoppable Force** — Win 5 consecutive rounds *(unlocks after Hot Hand · Badge: `IRON STREAK`)*
5. **Lightning Clash** — Win a match within 45 seconds *(unlocks after Sigma Slayer · Badge: `CHRONO CHAMPION`)*

---

## AI Personalities

| Rival | Difficulty | Strategy & Behavior | Randomness Floor |
| --- | --- | --- | --- |
| **NOOB BOT** | Easy | Funny, unpredictable rookie; mostly random with occasional goofy repeats and zero prediction. | ~85% random / ~15% repeat |
| **TOXIC BOT** | Medium | Aggressive, sarcastic provocateur; tracks recent repeats and overall favorite move to counter. | 50% random |
| **SIGMA BOT** | Hard | Analytical grandmaster; weights overall frequency (35%), recent 3-move window (30%), order-1 Markov transitions (25%), and repeat pairs (10%). | 30% random (always beatable) |

All rivals open Round 1 fairly with a random move. AI memory resets automatically on every new match, restart, or opponent switch.

---

## Meme & Audio System

- **Meme Reaction Engine (`js/memes.js`)** — Supports 8 triggers (`playerWin`, `playerLoss`, `draw`, `winStreak`, `lossStreak`, `matchVictory`, `matchDefeat`, `matchDraw`) with custom emoji, title, character dialogue, animation (`pop`, `shake`, `bounce`, `wobble`, `glitch`, `glow`), and sound cue. Never repeats the same line consecutively within the same trigger pool.
- **Sound Effects Engine (`js/sound.js`)** — Powered by the native Web Audio API so all audio works offline with zero broken requests:
  - `buttonClick` · `vineBoom` · `bruh` · `sadViolin` · `metalPipe` · `victory` · `crowdCheer`
- **Background Music** — Soft looping futuristic synthwave track that unlocks on the first user gesture, pauses cleanly during game pause or hidden browser tabs, and respects mute/volume settings.
- **Custom Audio Overrides** — Drop local `.mp3`/`.wav` files into `assets/sounds/` and call `window.ClashSound.registerAudioFile('vineBoom', 'assets/sounds/vine-boom.mp3')`.

---

## Leaderboard & Achievements

Career statistics are stored locally in the browser under three **isolated** `localStorage` keys:

- `clash_of_hands_settings_v1` — SFX/BGM toggles & volume levels (`0–100`).
- `clash_of_hands_modes_v1` — Best Survival streak, best Time Attack score, and Challenge records.
- `clash_of_hands_stats_v1` — Career totals, Win Rate, streaks, rival head-to-head, recent match history (last 10), and achievements.

### Tracked Statistics
Total Matches · Total Rounds · Total Wins · Total Losses · Total Draws · Overall Win Rate `(Wins / Matches) × 100` (safe `0%` at zero matches) · Current Win Streak · Best Win Streak · Total Survival Wins · Best Survival Streak · Best Time Attack Score · Rival Head-to-Head · Recent Match History

### Unlockable Achievements (8)
- 🏆 **First Victory** — Win your first completed match
- 🔥 **Hot Streak** — Win 3 matches in a row
- ⚡ **Arcade Legend** — Reach a 5-match winning streak
- 🎮 **Arena Veteran** — Complete 10 total matches
- 👑 **Sigma Hunter** — Defeat `SIGMA BOT` in a match
- 🛡️ **Survival Expert** — Reach a 5-win streak in Endless Survival
- ⏱️ **Time Crusher** — Score 10+ points in Time Attack
- 🌟 **Triple Threat** — Defeat all three rivals (`NOOB`, `TOXIC`, `SIGMA`)

Resetting career stats uses a safe two-step in-page confirmation and **never** deletes your audio settings or Challenge/Mode records.

---

## Technologies Used

- **HTML5** — Semantic structure, accessible modals, inline SVG logo & icons
- **CSS3** — Modular stylesheets, custom properties (design tokens), glassmorphism, keyframe animations, `prefers-reduced-motion`, responsive media queries
- **Vanilla JavaScript (ES6+)** — Classic modular scripts (zero CORS issues on `file://` or GitHub Pages)
- **Web Audio API** — Procedural SFX synthesis & synthwave music loop (plus optional `HTMLAudioElement` override)
- **Browser `localStorage`** — Client-side persistence with safe parsing, clamping, and error handling

---

## Installation Instructions

No build tools, package managers, or servers are required.

1. **Clone or download** this repository:
   ```bash
   git clone https://github.com/<your-username>/CLASH-OF-HANDS.git
   cd CLASH-OF-HANDS
   ```
2. Open **`index.html`** directly in any modern browser (Chrome, Edge, Firefox, or Safari).

*(Optional)* For local HTTP preview, use VS Code Live Server or:
```bash
python -m http.server 8000
```
and visit `http://localhost:8000`.

---

## Gameplay Instructions

1. Click **PLAY NOW** to pick a rival (`NOOB BOT`, `TOXIC BOT`, or `SIGMA BOT`), or click **GAME MODES** to select *Classic Battle*, *Endless Survival*, *Time Attack*, or *Challenge Mode*.
2. Enter the Arena and click **START MATCH** (or *Start Run* / *Start 60s* / *Start Trial*).
3. Select **Rock**, **Paper**, or **Scissors** — watch the `3 → 2 → 1 → FIGHT!` countdown reveal both moves, meme reaction, and SFX.
4. Press **`ESC`** or click **PAUSE** to pause timers & music, tweak **Settings**, or read **How to Play**.
5. Check **LEADERBOARD** anytime from the Main Menu or outcome screens to review career stats, history, and achievements.

**Rules Quick Reference:** Rock crushes Scissors · Scissors slices Paper · Paper covers Rock · Same move = Draw.

---

## Screenshots

> Add your captured gameplay screenshots to `assets/images/screenshots/` and replace the placeholders below before publishing a showcase post.

| Main Menu | Character Selection | Game Arena |
| :---: | :---: | :---: |
| *Add screenshot here* | *Add screenshot here* | *Add screenshot here* |

| Game Modes & Challenges | Leaderboard & Achievements | Victory / Defeat Screen |
| :---: | :---: | :---: |
| *Add screenshot here* | *Add screenshot here* | *Add screenshot here* |

---

## Project Structure

```text
CLASH-OF-HANDS/
├── index.html                  # Main entry point (loads CSS & classic JS in dependency order)
├── .gitignore                  # Excludes IDE settings, OS metadata, logs & temp files
├── README.md                   # Project documentation & deployment guide
├── css/
│   ├── style.css               # Design tokens, atmospheric background, shared buttons & modals
│   ├── menu.css                # Menu, Character Select, Modes, Challenges, Leaderboard & Achievements
│   ├── game.css                # Arena layout, countdown, mode chips, move dock & outcome screens
│   ├── animations.css          # Screen/modal transitions, bot idles, reaction FX & reduced motion
│   └── responsive.css          # Breakpoints: 1080px, 900px, 640px, 420px
├── js/
│   ├── ui.js                   # Screen routing, modal manager, rival sync & persisted settings
│   ├── sound.js                # Web Audio API SFX synthesizer & synthwave BGM engine
│   ├── memes.js                # Character-specific meme reactions & animation trigger engine
│   ├── bot-ai.js               # Adaptive AI & in-memory player history analytics
│   ├── game-modes.js           # Classic, Survival, Time Attack & Challenge Mode engine
│   ├── storage.js              # Career statistics, rival records, history & achievements
│   ├── game.js                 # Core match engine, countdown, pause/resume & DOM sync
│   └── main.js                 # App bootstrap, event wiring, visibility handling & particles
└── assets/
    ├── images/
    │   ├── characters/
    │   │   ├── noob-bot.jpg
    │   │   ├── toxic-bot.jpg
    │   │   ├── sigma-bot.jpg
    │   │   └── player-avatar.jpg
    │   └── backgrounds/
    │       └── arcade-bg.jpg
    └── sounds/
        └── .gitkeep            # Reserved for optional local .mp3/.wav audio overrides
```

---

## Future Scope

- Custom recorded meme SFX packs and optional voice lines inside `assets/sounds/`.
- Local 2-player pass-and-play mode on the same device.
- Best-of-3 / Best-of-7 configurable match lengths in Classic Battle.
- Optional export/import of `localStorage` career backup JSON.
- Extended seasonal challenges, custom themes, and webcam hand-gesture recognition mode.
- Full online multiplayer leaderboard & friend lobbies (requires optional backend).

---

## License

This project is open for educational and portfolio use. Feel free to fork and customize.
