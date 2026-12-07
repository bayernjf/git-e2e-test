# Steel Sentinel

A dependency-free, offline tank battle game for the browser. Defend the eagle, destroy two waves of hostile armor, and keep your squadron alive.

## Run

Serve this directory with any static file server, for example:

```sh
cd web-tank-battle
python3 -m http.server 8080
```

Then open <http://localhost:8080>. You can also open `index.html` directly in a modern browser; no build step, package installation, network request, or external asset is required.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Four-direction pad |
| Fire | Space | FIRE button |
| Pause / resume | P | Pause button |
| Restart | R | — |
| Start / confirm | Enter or the action button | Action button |

Hold fire to shoot whenever the cannon is ready.

## Mission rules

- Your tank has three lives. Respawn briefly grants a protective shield.
- Brick walls can be shot away. Steel walls stop shots and cannot be destroyed.
- The eagle is inside the brick bunker at the bottom. An enemy shell destroys it immediately.
- Enemy tanks spawn in waves and pursue either the eagle or your tank. They fire when aligned and occasionally at random.
- Three enemy classes appear:
  - **Assault:** standard speed and armor, 100 points.
  - **Raider:** fast but lightly armored, 200 points.
  - **Heavy:** three armor hits, 300 points.
- Clear all five tanks in wave one and all seven in wave two to win. The remaining-hostiles counter includes tanks waiting to spawn.
- Losing all lives or losing the eagle ends the run. Clearing the final wave wins it.
- A best score is saved locally when storage is available. Storage errors are ignored.

## Files

- `index.html` — page structure, HUD, overlays, and touch controls.
- `styles.css` — responsive visual system and mobile layout.
- `game.js` — fixed-step simulation, canvas rendering, input, collisions, AI, and audio-free effects.
- `README.md` — controls and implementation notes.

All graphics are drawn with Canvas 2D and CSS. The game has no copyrighted Battle City assets, fonts, images, audio, or runtime dependencies.
