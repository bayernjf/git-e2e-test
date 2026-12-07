(() => {
"use strict";

const TILE = 32;
const GRID = 20;
const WIDTH = TILE * GRID;
const HEIGHT = TILE * GRID;
const TANK_SIZE = 28;
const PLAYER_SPAWN = { col: 6, row: 18 };
const ENEMY_SPAWNS = [{ col: 1, row: 0 }, { col: 9, row: 0 }, { col: 18, row: 0 }];
const DIRS = {
  up: { x: 0, y: -1, angle: 0 },
  right: { x: 1, y: 0, angle: Math.PI / 2 },
  down: { x: 0, y: 1, angle: Math.PI },
  left: { x: -1, y: 0, angle: -Math.PI / 2 }
};
const DIR_NAMES = Object.keys(DIRS);
const WAVES = [
  { count: 5, active: 3, speed: 1 },
  { count: 7, active: 4, speed: 1.08 }
];
const VARIANTS = {
  normal: { hp: 1, speed: 55, score: 100, color: "#d7a35d", rate: [1.7, 2.8] },
  swift: { hp: 1, speed: 84, score: 200, color: "#70c8dc", rate: [1.3, 2.2] },
  armored: { hp: 3, speed: 43, score: 300, color: "#d9695e", rate: [2, 3.1] }
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function center(entity) {
  return { x: entity.x + entity.w / 2, y: entity.y + entity.h / 2 };
}

function makeMap() {
  const cells = Array.from({ length: GRID }, () => Array(GRID).fill(0));
  const rect = (col, row, w, h, type) => {
    for (let y = row; y < row + h; y++) {
      for (let x = col; x < col + w; x++) cells[y][x] = type;
    }
  };

  rect(2, 4, 2, 2, 1);
  rect(6, 4, 2, 2, 1);
  rect(12, 4, 2, 2, 1);
  rect(16, 4, 2, 2, 1);
  rect(9, 4, 2, 1, 2);
  rect(4, 8, 2, 2, 1);
  rect(14, 8, 2, 2, 1);
  rect(9, 8, 2, 2, 2);
  rect(2, 11, 2, 2, 1);
  rect(6, 12, 2, 2, 1);
  rect(12, 12, 2, 2, 1);
  rect(16, 11, 2, 2, 1);
  rect(4, 11, 1, 2, 2);
  rect(15, 11, 1, 2, 2);
  rect(8, 14, 1, 2, 1);
  rect(11, 14, 1, 2, 1);

  // The eagle sits in a brick bunker at the bottom of the arena.
  rect(8, 17, 1, 3, 1);
  rect(11, 17, 1, 3, 1);
  rect(9, 17, 2, 1, 1);
  return cells;
}

class Input {
  constructor(game) {
    this.game = game;
    this.keys = new Set();
    this.touch = new Set();
    this.lastDirection = "up";
    this.bindKeyboard();
    this.bindTouch();
  }

  bindKeyboard() {
    const map = {
      ArrowUp: "up", KeyW: "up", ArrowRight: "right", KeyD: "right",
      ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left",
      Space: "fire"
    };
    window.addEventListener("keydown", event => {
      if (map[event.code]) {
        event.preventDefault();
        if (!event.repeat) this.press(map[event.code], this.keys);
        this.keys.add(map[event.code]);
      }
      if (event.code === "KeyP" && !event.repeat) {
        event.preventDefault();
        this.game.togglePause();
      }
      if (event.code === "KeyR" && !event.repeat) {
        event.preventDefault();
        this.game.restart();
      }
      if (event.code === "Enter" && !event.repeat) this.game.primaryAction();
    });
    window.addEventListener("keyup", event => {
      if (map[event.code]) {
        event.preventDefault();
        this.keys.delete(map[event.code]);
      }
    });
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.touch.clear();
      this.game.clearTouchStates();
    });
  }

  press(action, set) {
    if (action !== "fire") this.lastDirection = action;
    set.add(action);
  }

  bindTouch() {
    document.querySelectorAll("[data-control]").forEach(button => {
      const action = button.dataset.control;
      const release = event => {
        if (event && event.pointerId !== undefined && button.hasPointerCapture(event.pointerId)) {
          button.releasePointerCapture(event.pointerId);
        }
        this.touch.delete(action);
        button.classList.remove("active");
      };
      button.addEventListener("pointerdown", event => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        this.press(action, this.touch);
        button.classList.add("active");
      });
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("lostpointercapture", release);
    });
  }

  held(action) {
    return this.keys.has(action) || this.touch.has(action);
  }

  direction() {
    if (this.held(this.lastDirection)) return this.lastDirection;
    return DIR_NAMES.find(name => this.held(name)) || null;
  }

  clear() {
    this.keys.clear();
    this.touch.clear();
  }
}

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.overlay = document.getElementById("overlay");
    this.overlayKicker = document.getElementById("overlay-kicker");
    this.overlayTitle = document.getElementById("overlay-title");
    this.overlayText = document.getElementById("overlay-text");
    this.primaryButton = document.getElementById("primary-button");
    this.briefing = document.getElementById("briefing");
    this.pauseButton = document.getElementById("pause-button");
    this.waveBanner = document.getElementById("wave-banner");
    this.scoreNode = document.getElementById("score");
    this.livesNode = document.getElementById("lives");
    this.remainingNode = document.getElementById("remaining");
    this.waveNode = document.getElementById("wave");
    this.bestNode = document.getElementById("best");
    this.input = new Input(this);
    this.state = "start";
    this.best = this.loadBest();
    this.hudSignature = "";
    this.score = 0;
    this.lives = 3;
    this.waveIndex = 0;
    this.map = makeMap();
    this.enemies = [];
    this.bullets = [];
    this.particles = [];
    this.floaters = [];
    this.spawnQueue = 0;
    this.spawnTimer = 0;
    this.waveDelay = 0;
    this.bannerTimer = 0;
    this.lastTime = 0;
    this.accumulator = 0;
    this.primaryButton.addEventListener("click", () => this.primaryAction());
    this.pauseButton.addEventListener("click", () => this.togglePause());
    this.updateHud();
    this.render(0);
    requestAnimationFrame(time => this.loop(time));
  }

  loadBest() {
    try {
      const value = Number.parseInt(localStorage.getItem("steel-sentinel-best"), 10);
      return Number.isFinite(value) && value > 0 ? value : 0;
    } catch (_) {
      return 0;
    }
  }

  saveBest() {
    if (this.score <= this.best) return;
    this.best = this.score;
    try {
      localStorage.setItem("steel-sentinel-best", String(this.best));
    } catch (_) {
      // Storage can be disabled; the current session still works.
    }
  }

  clearTouchStates() {
    this.input.touch.clear();
    document.querySelectorAll(".touch-key, .fire-button").forEach(button => {
      button.classList.remove("active");
    });
  }

  primaryAction() {
    if (this.state === "start" || this.state === "gameover" || this.state === "win") {
      this.startRun();
    } else if (this.state === "paused") {
      this.resume();
    }
  }

  restart() {
    this.input.clear();
    this.startRun();
  }

  startRun() {
    this.score = 0;
    this.lives = 3;
    this.waveIndex = 0;
    this.map = makeMap();
    this.enemies = [];
    this.bullets = [];
    this.particles = [];
    this.floaters = [];
    this.base = { x: 9 * TILE + 2, y: 18 * TILE + 2, w: 60, h: 60, alive: true };
    this.player = this.makeTank(PLAYER_SPAWN.col, PLAYER_SPAWN.row, "player");
    this.player.shield = 2;
    this.respawnTimer = 0;
    this.waveDelay = 0;
    this.state = "playing";
    this.overlay.hidden = true;
    this.pauseButton.textContent = "Ⅱ";
    this.pauseButton.setAttribute("aria-label", "Pause game");
    this.beginWave(0);
    this.updateHud();
  }

  beginWave(index) {
    this.waveIndex = index;
    this.spawnQueue = WAVES[index].count;
    this.spawnTimer = 0.8;
    this.waveDelay = 0;
    this.showBanner(index === 0 ? "WAVE 1 · INCOMING" : "WAVE 2 · ARMOR DIVISION", 2);
    this.updateHud();
  }

  showBanner(text, duration) {
    this.waveBanner.textContent = text;
    this.waveBanner.classList.add("show");
    this.bannerTimer = duration;
  }

  togglePause() {
    if (this.state === "playing") this.pause();
    else if (this.state === "paused") this.resume();
  }

  pause() {
    if (this.state !== "playing") return;
    this.state = "paused";
    this.input.clear();
    this.showOverlay("TACTICAL HOLD", "PAUSED", "The battlefield is on standby. Resume when you are ready.", "RESUME MISSION");
    this.pauseButton.textContent = "▶";
    this.pauseButton.setAttribute("aria-label", "Resume game");
  }

  resume() {
    if (this.state !== "paused") return;
    this.state = "playing";
    this.overlay.hidden = true;
    this.pauseButton.textContent = "Ⅱ";
    this.pauseButton.setAttribute("aria-label", "Pause game");
    this.lastTime = performance.now();
  }

  endRun(victory) {
    if (this.state === "gameover" || this.state === "win") return;
    this.state = victory ? "win" : "gameover";
    this.input.clear();
    this.saveBest();
    this.updateHud();
    if (victory) {
      this.showOverlay("SECTOR SECURED", "VICTORY", `All hostile waves eliminated. Final score: ${this.score.toString().padStart(6, "0")}.`, "PLAY AGAIN");
    } else if (this.base.alive) {
      this.showOverlay("MISSION FAILED", "SQUADRON LOST", `Your tank squadron has been exhausted. Final score: ${this.score.toString().padStart(6, "0")}.`, "RETRY MISSION");
    } else {
      this.showOverlay("MISSION FAILED", "EAGLE LOST", `The eagle has fallen. Sector 07 is lost. Final score: ${this.score.toString().padStart(6, "0")}.`, "RETRY MISSION");
    }
    this.pauseButton.textContent = "Ⅱ";
    this.updateHud();
  }

  showOverlay(kicker, title, text, button) {
    this.overlayKicker.textContent = kicker;
    this.overlayTitle.textContent = title;
    this.overlayText.textContent = text;
    this.primaryButton.textContent = button;
    this.briefing.hidden = true;
    this.overlay.hidden = false;
  }

  updateHud() {
    const alive = this.enemies ? this.enemies.length : 0;
    const queued = this.spawnQueue || 0;
    const values = [this.score, this.lives, alive + queued, this.waveIndex, this.best];
    const signature = values.join("|");
    if (signature === this.hudSignature) return;
    this.hudSignature = signature;
    this.scoreNode.textContent = String(this.score).padStart(6, "0");
    this.livesNode.textContent = String(Math.max(0, this.lives));
    this.remainingNode.textContent = String(alive + queued);
    this.waveNode.textContent = `${Math.min(this.waveIndex + 1, WAVES.length)} / ${WAVES.length}`;
    this.bestNode.textContent = String(this.best).padStart(6, "0");
  }

  makeTank(col, row, team, variant) {
    const type = variant || (team === "player" ? "player" : "normal");
    const stats = VARIANTS[type] || { hp: 1, speed: 118, rate: [0.38, 0.38] };
    return {
      x: col * TILE + 2, y: row * TILE + 2, w: TANK_SIZE, h: TANK_SIZE,
      team, variant: type, dir: "up", hp: stats.hp, maxHp: stats.hp,
      speed: team === "player" ? 122 : stats.speed * WAVES[this.waveIndex].speed,
      cooldown: team === "player" ? 0 : 1 + Math.random(),
      aiTimer: 0, blocked: false, alive: true, shield: 0, flash: 0,
      spawn: team === "enemy" ? 0.65 : 0, track: 0
    };
  }

  tileAtPixel(x, y) {
    const col = Math.floor(x / TILE);
    const row = Math.floor(y / TILE);
    if (col < 0 || row < 0 || col >= GRID || row >= GRID) return 2;
    return this.map[row][col];
  }

  mapCollides(x, y, w, h) {
    const left = Math.floor(x / TILE);
    const right = Math.floor((x + w - 0.01) / TILE);
    const top = Math.floor(y / TILE);
    const bottom = Math.floor((y + h - 0.01) / TILE);
    for (let row = top; row <= bottom; row++) {
      for (let col = left; col <= right; col++) {
        if (row < 0 || col < 0 || row >= GRID || col >= GRID || this.map[row][col]) return true;
      }
    }
    return false;
  }

  tankCollides(tank, x, y) {
    if (this.mapCollides(x, y, tank.w, tank.h)) return true;
    const body = { x, y, w: tank.w, h: tank.h };
    if (this.base.alive && overlaps(body, this.base)) return true;
    const tanks = [this.player, ...this.enemies];
    return tanks.some(other => other !== tank && other.alive && other.spawn <= 0 && overlaps(body, other));
  }

  snapForTurn(tank, nextDir) {
    const vertical = nextDir === "up" || nextDir === "down";
    const coordinate = vertical ? tank.x : tank.y;
    const target = Math.round((coordinate - 2) / TILE) * TILE + 2;
    if (Math.abs(target - coordinate) > 9) return;
    const x = vertical ? target : tank.x;
    const y = vertical ? tank.y : target;
    if (!this.mapCollides(x, y, tank.w, tank.h)) {
      tank.x = x;
      tank.y = y;
    }
  }

  moveTank(tank, dir, dt) {
    if (tank.dir !== dir) {
      tank.dir = dir;
      this.snapForTurn(tank, dir);
    }
    const vector = DIRS[dir];
    const distance = tank.speed * dt;
    const oldX = tank.x;
    const oldY = tank.y;
    const nextX = tank.x + vector.x * distance;
    const nextY = tank.y + vector.y * distance;
    if (vector.x && !this.tankCollides(tank, nextX, tank.y)) tank.x = nextX;
    if (vector.y && !this.tankCollides(tank, tank.x, nextY)) tank.y = nextY;
    tank.blocked = Math.abs(tank.x - oldX) + Math.abs(tank.y - oldY) < distance * 0.25;
    if (!tank.blocked) tank.track += distance;
    tank.x = clamp(tank.x, 0, WIDTH - tank.w);
    tank.y = clamp(tank.y, 0, HEIGHT - tank.h);
  }

  fire(tank) {
    if (tank.cooldown > 0 || !tank.alive || tank.spawn > 0) return;
    const vector = DIRS[tank.dir];
    const middle = center(tank);
    const muzzleDistance = 21;
    const size = 6;
    const speed = tank.team === "player" ? 350 : 215;
    this.bullets.push({
      x: middle.x + vector.x * muzzleDistance - size / 2,
      y: middle.y + vector.y * muzzleDistance - size / 2,
      w: size, h: size, dir: tank.dir,
      vx: vector.x * speed, vy: vector.y * speed,
      owner: tank.team, damage: 1, dead: false
    });
    tank.cooldown = tank.team === "player" ? 0.38 : this.enemyRate(tank);
    this.spawnParticles(middle.x + vector.x * 20, middle.y + vector.y * 20, "#ffd98a", 4, 45);
  }

  enemyRate(tank) {
    const range = VARIANTS[tank.variant].rate;
    return range[0] + Math.random() * (range[1] - range[0]);
  }

  spawnEnemy() {
    const index = WAVES[this.waveIndex].count - this.spawnQueue;
    let variant = "normal";
    if ((index + 1) % 3 === 0) variant = "swift";
    if (this.waveIndex === 1 && (index + 1) % 4 === 0) variant = "armored";
    const order = [0, 2, 1];
    for (let attempt = 0; attempt < order.length; attempt++) {
      const spawn = ENEMY_SPAWNS[order[(index + attempt) % order.length]];
      const enemy = this.makeTank(spawn.col, spawn.row, "enemy", variant);
      const occupied = this.enemies.some(other => overlaps(enemy, other));
      if (!occupied && !overlaps(enemy, this.player)) {
        this.enemies.push(enemy);
        this.spawnQueue--;
        this.spawnParticles(enemy.x + 14, enemy.y + 14, "#ffc857", 14, 70);
        this.updateHud();
        return;
      }
    }
    this.spawnTimer = 0.5;
  }

  update(dt) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.waveBanner.classList.remove("show");
    }
    this.updateParticles(dt);
    if (this.state !== "playing") return;

    if (!this.player.alive && this.lives > 0) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) this.respawnPlayer();
    }

    if (this.player.alive) {
      const direction = this.input.direction();
      if (direction) this.moveTank(this.player, direction, dt);
      if (this.input.held("fire")) this.fire(this.player);
      this.player.cooldown = Math.max(0, this.player.cooldown - dt);
      this.player.shield = Math.max(0, this.player.shield - dt);
      this.player.flash = Math.max(0, this.player.flash - dt);
    }

    this.updateEnemies(dt);
    if (this.state === "playing") this.updateBullets(dt);
    if (this.state === "playing") this.checkWaveProgress(dt);
    this.updateHud();
  }

  updateEnemies(dt) {
    if (this.spawnQueue > 0 && this.enemies.length < WAVES[this.waveIndex].active) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnEnemy();
        if (this.spawnTimer <= 0) this.spawnTimer = 1.5;
      }
    }

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      enemy.flash = Math.max(0, enemy.flash - dt);
      if (enemy.spawn > 0) {
        enemy.spawn -= dt;
        continue;
      }
      enemy.cooldown = Math.max(0, enemy.cooldown - dt);
      enemy.aiTimer -= dt;
      if (enemy.aiTimer <= 0 || enemy.blocked) {
        this.chooseEnemyDirection(enemy);
        enemy.aiTimer = 0.7 + Math.random() * 1.5;
      }
      this.moveTank(enemy, enemy.dir, dt);
      if (enemy.cooldown <= 0 && this.hasLineOfSight(enemy)) this.fire(enemy);
      else if (enemy.cooldown <= 0 && Math.random() < dt * 0.8) this.fire(enemy);
    }
  }

  chooseEnemyDirection(enemy) {
    const targetBase = this.base.alive && Math.random() < 0.58;
    const target = targetBase ? center(this.base) : center(this.player);
    const origin = center(enemy);
    const horizontal = Math.abs(target.x - origin.x);
    const vertical = Math.abs(target.y - origin.y);
    const choices = [];
    if (vertical > 24) choices.push(target.y > origin.y ? "down" : "up");
    if (horizontal > 24) choices.push(target.x > origin.x ? "right" : "left");
    choices.push(...DIR_NAMES.filter(name => !choices.includes(name)));
    if (enemy.blocked || Math.random() < 0.25) {
      choices.sort(() => Math.random() - 0.5);
    } else if (choices.length > 1 && Math.random() < 0.22) {
      choices.reverse();
    }
    enemy.dir = choices[0] || "down";
  }

  hasLineOfSight(enemy) {
    if (!this.player.alive && !this.base.alive) return false;
    const origin = center(enemy);
    const targets = [this.base, this.player].filter(Boolean).filter(target => target.alive);
    for (const target of targets) {
      const point = center(target);
      const alignedX = Math.abs(origin.x - point.x) < 22;
      const alignedY = Math.abs(origin.y - point.y) < 22;
      if ((alignedX || alignedY) && (enemy.dir === "down" || enemy.dir === "up" || enemy.dir === "left" || enemy.dir === "right")) {
        if (alignedX && ((enemy.dir === "down" && point.y > origin.y) || (enemy.dir === "up" && point.y < origin.y))) return true;
        if (alignedY && ((enemy.dir === "right" && point.x > origin.x) || (enemy.dir === "left" && point.x < origin.x))) return true;
      }
    }
    return false;
  }

  respawnPlayer() {
    const player = this.makeTank(PLAYER_SPAWN.col, PLAYER_SPAWN.row, "player");
    player.shield = 2.2;
    if (this.tankCollides(player, player.x, player.y)) {
      this.respawnTimer = 0.5;
      return;
    }
    this.player = player;
    this.spawnParticles(player.x + 14, player.y + 14, "#8ef0b6", 18, 80);
  }

  damagePlayer() {
    if (!this.player.alive || this.player.shield > 0) return;
    this.player.alive = false;
    this.explode(this.player.x + 14, this.player.y + 14, "#8ef0b6");
    this.lives--;
    if (this.lives <= 0) {
      this.endRun(false);
    } else {
      this.respawnTimer = 1.3;
    }
  }

  damageEnemy(enemy, bullet) {
    enemy.hp -= bullet.damage;
    enemy.flash = 0.12;
    if (enemy.hp > 0) {
      this.spawnParticles(bullet.x, bullet.y, "#ffd98a", 5, 55);
      return;
    }
    enemy.alive = false;
    const points = VARIANTS[enemy.variant].score;
    this.score += points;
    this.floaters.push({ x: enemy.x + 14, y: enemy.y, text: `+${points}`, life: 1 });
    this.explode(enemy.x + 14, enemy.y + 14, VARIANTS[enemy.variant].color);
    this.enemies = this.enemies.filter(other => other !== enemy);
  }

  damageBase() {
    if (!this.base.alive) return;
    this.base.alive = false;
    this.explode(this.base.x + 30, this.base.y + 30, "#ffc857");
    this.endRun(false);
  }

  updateBullets(dt) {
    for (const bullet of this.bullets) {
      if (bullet.dead) continue;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (bullet.x < 0 || bullet.y < 0 || bullet.x + bullet.w > WIDTH || bullet.y + bullet.h > HEIGHT) {
        bullet.dead = true;
        this.spawnParticles(bullet.x, bullet.y, "#91a8b3", 4, 45);
        continue;
      }

      if (this.bulletHitsWalls(bullet)) continue;
      if (this.base.alive && bullet.owner === "enemy" && overlaps(bullet, this.base)) {
        bullet.dead = true;
        this.damageBase();
        continue;
      }

      if (bullet.owner === "player") {
        for (const enemy of this.enemies) {
          if (enemy.alive && enemy.spawn <= 0 && overlaps(bullet, enemy)) {
            bullet.dead = true;
            this.damageEnemy(enemy, bullet);
            break;
          }
        }
      } else if (this.player.alive && this.player.spawn <= 0 && overlaps(bullet, this.player)) {
        bullet.dead = true;
        this.damagePlayer();
      }
    }
    this.bullets = this.bullets.filter(bullet => !bullet.dead);
  }

  bulletHitsWalls(bullet) {
    const left = Math.floor(bullet.x / TILE);
    const right = Math.floor((bullet.x + bullet.w - 0.01) / TILE);
    const top = Math.floor(bullet.y / TILE);
    const bottom = Math.floor((bullet.y + bullet.h - 0.01) / TILE);
    let hit = false;
    for (let row = top; row <= bottom; row++) {
      for (let col = left; col <= right; col++) {
        if (row < 0 || col < 0 || row >= GRID || col >= GRID) continue;
        const tile = this.map[row][col];
        if (!tile) continue;
        hit = true;
        if (tile === 1) {
          this.map[row][col] = 0;
          this.spawnParticles(col * TILE + 16, row * TILE + 16, "#c7784d", 8, 85);
        } else {
          this.spawnParticles(bullet.x + 3, bullet.y + 3, "#d6e6ec", 4, 60);
        }
      }
    }
    if (hit) bullet.dead = true;
    return hit;
  }

  checkWaveProgress(dt) {
    if (this.state !== "playing" || this.spawnQueue > 0 || this.enemies.length > 0) return;
    if (this.waveIndex === WAVES.length - 1) {
      this.endRun(true);
      return;
    }
    this.waveDelay += dt;
    if (this.waveDelay > 2.4) this.beginWave(this.waveIndex + 1);
  }

  spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.35 + Math.random() * 0.65);
      this.particles.push({
        x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity,
        life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color,
        size: 1.5 + Math.random() * 2.5
      });
    }
  }

  explode(x, y, color) {
    this.spawnParticles(x, y, "#ffd98a", 16, 130);
    this.spawnParticles(x, y, color, 22, 100);
    this.particles.push({ x, y, vx: 0, vy: 0, life: 0.32, maxLife: 0.32, color: "#fff2c2", size: 26, ring: true });
  }

  updateParticles(dt) {
    for (const particle of this.particles) {
      particle.life -= dt;
      if (!particle.ring) {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.vx *= 0.96;
        particle.vy *= 0.96;
      }
    }
    this.particles = this.particles.filter(particle => particle.life > 0);
    for (const floater of this.floaters) {
      floater.life -= dt;
      floater.y -= 24 * dt;
    }
    this.floaters = this.floaters.filter(floater => floater.life > 0);
  }

  loop(time) {
    const elapsed = Math.min(0.1, (time - this.lastTime) / 1000 || 0);
    this.lastTime = time;
    if (this.state === "playing") {
      this.accumulator += elapsed;
      const step = 1 / 120;
      while (this.accumulator >= step) {
        this.update(step);
        this.accumulator -= step;
      }
    }
    this.render(time / 1000);
    requestAnimationFrame(next => this.loop(next));
  }

  render(time) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    this.drawFloor(ctx, time);
    this.drawWalls(ctx);
    this.drawBase(ctx, time);
    for (const enemy of this.enemies) this.drawTank(ctx, enemy, time);
    if (this.player) this.drawTank(ctx, this.player, time);
    this.drawBullets(ctx);
    this.drawParticles(ctx);
    this.drawArenaFrame(ctx);
  }

  drawFloor(ctx) {
    ctx.fillStyle = "#08151d";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const glow = ctx.createRadialGradient(320, 290, 30, 320, 320, 460);
    glow.addColorStop(0, "rgba(30, 65, 74, .24)");
    glow.addColorStop(1, "rgba(2, 8, 12, .35)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.strokeStyle = "rgba(91, 132, 145, .055)";
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID; i++) {
      ctx.beginPath();
      ctx.moveTo(i * TILE + 0.5, 0);
      ctx.lineTo(i * TILE + 0.5, HEIGHT);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * TILE + 0.5);
      ctx.lineTo(WIDTH, i * TILE + 0.5);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(142, 240, 182, .12)";
    for (let y = 1; y < GRID; y += 2) {
      for (let x = 1; x < GRID; x += 2) ctx.fillRect(x * TILE + 15, y * TILE + 15, 2, 2);
    }
  }

  drawWalls(ctx) {
    for (let row = 0; row < GRID; row++) {
      for (let col = 0; col < GRID; col++) {
        const tile = this.map[row][col];
        if (!tile) continue;
        const x = col * TILE;
        const y = row * TILE;
        if (tile === 1) this.drawBrick(ctx, x, y);
        else this.drawSteel(ctx, x, y);
      }
    }
  }

  drawBrick(ctx, x, y) {
    ctx.fillStyle = "#542f25";
    ctx.fillRect(x, y, TILE, TILE);
    for (let row = 0; row < 4; row++) {
      const offset = row % 2 ? -8 : 0;
      for (let col = -1; col < 3; col++) {
        const bx = x + offset + col * 16 + 1;
        const by = y + row * 8 + 1;
        ctx.fillStyle = (row + col) % 3 === 0 ? "#c4774d" : "#a95f40";
        ctx.fillRect(bx, by, 14, 6);
        ctx.fillStyle = "rgba(255, 193, 132, .18)";
        ctx.fillRect(bx, by, 14, 1);
      }
    }
  }

  drawSteel(ctx, x, y) {
    ctx.fillStyle = "#354b58";
    ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
    const gradient = ctx.createLinearGradient(x, y, x + TILE, y + TILE);
    gradient.addColorStop(0, "#b7cbd2");
    gradient.addColorStop(0.48, "#6f8996");
    gradient.addColorStop(0.52, "#4d6573");
    gradient.addColorStop(1, "#91aab5");
    ctx.fillStyle = gradient;
    ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
    ctx.strokeStyle = "#d9e8eb";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 5.5, y + 5.5, TILE - 11, TILE - 11);
    ctx.fillStyle = "#263b47";
    for (const [rx, ry] of [[7, 7], [23, 7], [7, 23], [23, 23]]) {
      ctx.fillRect(x + rx, y + ry, 2, 2);
    }
  }

  drawBase(ctx, time) {
    const base = this.base;
    if (!base) return;
    const x = 9 * TILE;
    const y = 18 * TILE;
    ctx.fillStyle = "#0b1b23";
    ctx.fillRect(x + 2, y + 2, 60, 60);
    if (!base.alive) {
      ctx.fillStyle = "#3b2923";
      ctx.fillRect(x + 12, y + 35, 12, 17);
      ctx.fillRect(x + 35, y + 27, 15, 25);
      ctx.strokeStyle = "#704438";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 14, y + 14);
      ctx.lineTo(x + 47, y + 48);
      ctx.moveTo(x + 47, y + 14);
      ctx.lineTo(x + 14, y + 48);
      ctx.stroke();
      return;
    }
    const pulse = 0.65 + Math.sin(time * 3) * 0.2;
    ctx.save();
    ctx.translate(x + 32, y + 32);
    ctx.shadowColor = `rgba(255, 200, 87, ${pulse})`;
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#ffc857";
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(6, -7);
    ctx.lineTo(22, -7);
    ctx.lineTo(10, 3);
    ctx.lineTo(14, 20);
    ctx.lineTo(0, 10);
    ctx.lineTo(-14, 20);
    ctx.lineTo(-10, 3);
    ctx.lineTo(-22, -7);
    ctx.lineTo(-6, -7);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fff0b3";
    ctx.fillRect(-3, -13, 6, 19);
    ctx.restore();
    ctx.strokeStyle = "rgba(255, 200, 87, .25)";
    ctx.strokeRect(x + 5.5, y + 5.5, 53, 53);
  }

  drawTank(ctx, tank, time) {
    if (!tank.alive) return;
    if (tank.spawn > 0) {
      const progress = 1 - tank.spawn / 0.65;
      const x = tank.x + 14;
      const y = tank.y + 14;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 5);
      ctx.strokeStyle = progress > 0.5 ? "#8ef0b6" : "#ffc857";
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(0, -11);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    const direction = DIRS[tank.dir];
    const color = tank.team === "player" ? "#8ef0b6" : VARIANTS[tank.variant].color;
    ctx.save();
    ctx.translate(tank.x + tank.w / 2, tank.y + tank.h / 2);
    ctx.rotate(direction.angle);
    if (tank.shield > 0) {
      ctx.strokeStyle = `rgba(142, 240, 182, ${0.45 + Math.sin(time * 12) * 0.25})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#050b0f";
    ctx.fillRect(-14, -13, 28, 26);

    const trackOffset = Math.floor(tank.track / 5) % 4;
    ctx.fillStyle = "#263b43";
    ctx.fillRect(-14, -12, 6, 24);
    ctx.fillRect(8, -12, 6, 24);
    ctx.fillStyle = "#607781";
    for (let i = -12 + trackOffset; i < 12; i += 5) {
      ctx.fillRect(-13, i, 4, 2);
      ctx.fillRect(9, i, 4, 2);
    }

    ctx.fillStyle = tank.flash > 0 ? "#ffffff" : color;
    ctx.fillRect(-8, -10, 16, 20);
    ctx.fillStyle = "rgba(255,255,255,.18)";
    ctx.fillRect(-6, -9, 3, 17);
    ctx.fillStyle = "#17262c";
    ctx.fillRect(-3, -7, 6, 13);
    ctx.fillStyle = tank.flash > 0 ? "#fff" : color;
    ctx.fillRect(-2, -16, 4, 13);
    ctx.beginPath();
    ctx.arc(0, 1, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(4, 13, 17, .7)";
    ctx.fillRect(-2, -1, 4, 4);

    if (tank.variant === "armored" && tank.hp > 1) {
      ctx.fillStyle = "#ffd98a";
      for (let i = 0; i < tank.hp; i++) ctx.fillRect(-6 + i * 5, 12, 3, 2);
    }
    ctx.restore();
  }

  drawBullets(ctx) {
    for (const bullet of this.bullets) {
      ctx.save();
      ctx.shadowColor = bullet.owner === "player" ? "#b7ffd2" : "#ff9b68";
      ctx.shadowBlur = 9;
      ctx.fillStyle = bullet.owner === "player" ? "#e2ffee" : "#ffd0a3";
      ctx.fillRect(bullet.x, bullet.y, bullet.w, bullet.h);
      ctx.restore();
    }
  }

  drawParticles(ctx) {
    for (const particle of this.particles) {
      const alpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (particle.ring) {
        const progress = 1 - alpha;
        ctx.strokeStyle = particle.color;
        ctx.lineWidth = 3 * alpha;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, 8 + progress * 35, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = particle.color;
        ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
      }
      ctx.restore();
    }
    ctx.textAlign = "center";
    ctx.font = "bold 12px monospace";
    for (const floater of this.floaters) {
      ctx.globalAlpha = clamp(floater.life, 0, 1);
      ctx.fillStyle = "#ffd98a";
      ctx.fillText(floater.text, floater.x, floater.y);
    }
    ctx.globalAlpha = 1;
  }

  drawArenaFrame(ctx) {
    ctx.strokeStyle = "rgba(142, 240, 182, .16)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, WIDTH - 2, HEIGHT - 2);
    ctx.fillStyle = "rgba(142, 240, 182, .45)";
    const corners = [[8, 8], [WIDTH - 8, 8], [8, HEIGHT - 8], [WIDTH - 8, HEIGHT - 8]];
    for (const [x, y] of corners) ctx.fillRect(x - 1, y - 1, 2, 2);
  }
}

const canvas = document.getElementById("battlefield");
new Game(canvas);
})();
