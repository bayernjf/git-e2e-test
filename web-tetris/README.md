# Neon Stack Tetris

A dependency-free, responsive Tetris game rendered with Canvas. Open `index.html` directly in a modern browser, or serve this directory with any static file server.

## Controls

- **← / →**: move
- **↑**: rotate (with basic wall kicks)
- **↓**: soft drop
- **Space**: hard drop
- **P**: pause / resume
- **R**: restart
- **Enter**: start / resume

Touch controls appear on narrow screens. The game includes all seven tetrominoes, a ghost piece, next-piece preview, line-clear scoring, ten-level speed progression, and a persisted local best score.

Scoring: 1 point per soft-drop cell, 2 per hard-drop cell, and 100 / 300 / 500 / 800 points for 1–4 cleared lines, multiplied by the current level. Every 10 lines increases the level and fall speed.

No build step, network requests, external fonts, images, audio, or packages are required. Best-score storage uses `localStorage` when available and silently falls back to an in-memory score if storage is blocked.
