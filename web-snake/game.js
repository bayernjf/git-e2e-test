"use strict";

const COLS = 20;
const ROWS = 20;
const START_STEP = 140;
const MIN_STEP = 70;
const DIRS = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
  left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
};

const $ = (id) => document.getElementById(id);
const canvas = $("board");
const ctx = canvas.getContext("2d");
const scoreEl = $("score");
const bestEl = $("best");
const overlay = $("overlay");
const overlayTitle = $("overlay-title");
const overlayText = $("overlay-text");
const primaryBtn = $("primary");
const pauseBtn = $("pause");

let snake = [];
let direction = DIRS.right;
let pendingDirs = [];
let food = { x: 14, y: 10 };
let score = 0;
let foodEaten = 0;
let best = loadBest();
let stepMs = START_STEP;
let status = "ready";
let lastTime = 0;
let accumulator = 0;
let frameId = 0;
let viewSize = 480;
let cell = 24;

function loadBest() {
  try { return Number(localStorage.getItem("snake-best")) || 0; }
  catch { return 0; }
}

function saveBest() {
  try { localStorage.setItem("snake-best", String(best)); } catch { /* storage unavailable */ }
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  viewSize = Math.max(1, rect.width);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(viewSize * dpr);
  canvas.height = Math.round(viewSize * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cell = viewSize / COLS;
  draw();
}

function drawGrid() {
  ctx.fillStyle = "#0e1728";
  ctx.fillRect(0, 0, viewSize, viewSize);
  ctx.strokeStyle = "#17243a";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < COLS; i++) {
    const p = Math.round(i * cell) + 0.5;
    ctx.moveTo(p, 0); ctx.lineTo(p, viewSize);
    ctx.moveTo(0, p); ctx.lineTo(viewSize, p);
  }
  ctx.stroke();
}

function drawFood() {
  if (!food) return;
  const cx = (food.x + 0.5) * cell;
  const cy = (food.y + 0.5) * cell;
  ctx.fillStyle = "#ff6b7a";
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.31, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd0d6";
  ctx.beginPath();
  ctx.arc(cx - cell * 0.09, cy - cell * 0.1, cell * 0.07, 0, Math.PI * 2);
  ctx.fill();
}

function drawSnake() {
  for (let i = snake.length - 1; i >= 0; i--) {
    const part = snake[i];
    const pad = i === 0 ? 1.5 : 2.5;
    ctx.fillStyle = i === 0 ? "#a7ffd6" : (i % 2 ? "#36cf91" : "#43e2a0");
    ctx.fillRect(part.x * cell + pad, part.y * cell + pad,
      cell - pad * 2, cell - pad * 2);
  }
  if (!snake.length) return;
  const head = snake[0];
  const cx = (head.x + 0.5) * cell;
  const cy = (head.y + 0.5) * cell;
  const px = -direction.y;
  const py = direction.x;
  ctx.fillStyle = "#08251b";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + direction.x * cell * 0.15 + px * side * cell * 0.18,
      cy + direction.y * cell * 0.15 + py * side * cell * 0.18,
      Math.max(1.4, cell * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
}

function draw() {
  drawGrid();
  drawFood();
  drawSnake();
}

function resetGame() {
  snake = [{ x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }];
  direction = DIRS.right;
  pendingDirs = [];
  score = 0;
  foodEaten = 0;
  stepMs = START_STEP;
  accumulator = 0;
  lastTime = 0;
  food = { x: 14, y: 10 };
  status = "ready";
  scoreEl.textContent = "0";
  bestEl.textContent = String(best);
  pauseBtn.disabled = true;
  pauseBtn.textContent = "Pause";
  draw();
}

function queueDirection(name) {
  const next = DIRS[name];
  if (!next || status !== "playing") return;
  const previous = pendingDirs.length ? pendingDirs[pendingDirs.length - 1] : direction;
  if (next === previous || (next.x === -previous.x && next.y === -previous.y)) return;
  if (pendingDirs.length < 2) pendingDirs.push(next);
}

function placeFood() {
  const free = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!snake.some((part) => part.x === x && part.y === y)) free.push({ x, y });
    }
  }
  food = free.length ? free[Math.floor(Math.random() * free.length)] : null;
}

function updateScore() {
  scoreEl.textContent = String(score);
  if (score > best) {
    best = score;
    bestEl.textContent = String(best);
    saveBest();
  }
}

function endGame(won) {
  status = won ? "won" : "over";
  cancelAnimationFrame(frameId);
  pauseBtn.disabled = true;
  pauseBtn.textContent = "Pause";
  overlayTitle.textContent = won ? "You win!" : "Game over";
  overlayText.textContent = `Score: ${score} · Best: ${best}`;
  primaryBtn.textContent = "Play again";
  overlay.classList.remove("hidden");
  draw();
}

function tick() {
  if (pendingDirs.length) direction = pendingDirs.shift();
  const head = snake[0];
  const next = { x: head.x + direction.x, y: head.y + direction.y };
  const eating = food && next.x === food.x && next.y === food.y;

  if (next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS) {
    endGame(false);
    return;
  }
  const body = eating ? snake : snake.slice(0, -1);
  if (body.some((part) => part.x === next.x && part.y === next.y)) {
    endGame(false);
    return;
  }

  snake.unshift(next);
  if (eating) {
    foodEaten++;
    score += 10;
    stepMs = Math.max(MIN_STEP, START_STEP - foodEaten * 4);
    updateScore();
    placeFood();
    if (!food) { endGame(true); return; }
  } else {
    snake.pop();
  }
  draw();
}

function frame(time) {
  if (status !== "playing") return;
  if (!lastTime) lastTime = time;
  accumulator += Math.min(time - lastTime, 250);
  lastTime = time;
  while (accumulator >= stepMs && status === "playing") {
    accumulator -= stepMs;
    tick();
  }
  if (status === "playing") frameId = requestAnimationFrame(frame);
}

function showOverlay(title, text, buttonLabel) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  primaryBtn.textContent = buttonLabel;
  overlay.classList.remove("hidden");
}

function startPlaying() {
  if (status === "playing") return;
  status = "playing";
  lastTime = 0;
  accumulator = 0;
  overlay.classList.add("hidden");
  pauseBtn.disabled = false;
  pauseBtn.textContent = "Pause";
  cancelAnimationFrame(frameId);
  frameId = requestAnimationFrame(frame);
  canvas.focus({ preventScroll: true });
}

function pauseGame() {
  if (status !== "playing") return;
  status = "paused";
  cancelAnimationFrame(frameId);
  pauseBtn.textContent = "Resume";
  showOverlay("Paused", "Take a breath. Your snake is waiting.", "Resume");
}

function togglePause() {
  if (status === "playing") pauseGame();
  else if (status === "paused") startPlaying();
}

function restartGame() {
  cancelAnimationFrame(frameId);
  resetGame();
  startPlaying();
}

primaryBtn.addEventListener("click", () => {
  if (status === "over" || status === "won") resetGame();
  startPlaying();
});
pauseBtn.addEventListener("click", togglePause);
$("restart").addEventListener("click", restartGame);

const keyNames = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  w: "up", s: "down", a: "left", d: "right",
  W: "up", S: "down", A: "left", D: "right"
};

document.addEventListener("keydown", (event) => {
  const dir = keyNames[event.key];
  if (dir) {
    event.preventDefault();
    queueDirection(dir);
    return;
  }
  if (event.key === " " && event.target.tagName !== "BUTTON") {
    event.preventDefault();
    if (status === "ready" || status === "over" || status === "won") {
      if (status !== "ready") resetGame();
      startPlaying();
    } else togglePause();
  } else if ((event.key === "p" || event.key === "P") && !event.repeat) {
    togglePause();
  } else if ((event.key === "r" || event.key === "R") && !event.repeat) {
    restartGame();
  }
});

document.querySelectorAll("[data-dir]").forEach((button) => {
  button.addEventListener("click", () => queueDirection(button.dataset.dir));
});

window.addEventListener("resize", resizeCanvas);
if ("ResizeObserver" in window) {
  new ResizeObserver(resizeCanvas).observe(canvas.parentElement);
}
bestEl.textContent = String(best);
resetGame();
resizeCanvas();
