# Snake

A dependency-free, static Canvas snake game.

Run it by opening `index.html` in a browser, or serve this directory:

```sh
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Controls

- Arrow keys or **WASD**: steer
- **Space** or **P**: pause/resume
- **R**: restart
- On-screen arrow buttons: steer on touch devices

Eat food to score 10 points and grow. The snake gets slightly faster as it eats. Hitting a wall or its own body ends the round. Best score is saved locally in your browser when localStorage is available.
