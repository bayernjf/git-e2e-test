(() => {
  'use strict';

  const COLS = 10;
  const ROWS = 20;
  const CELL = 30;
  const COLORS = {
    I: '#53e6dc', O: '#f7d65d', T: '#b98cff',
    S: '#7ee081', Z: '#ff6b7a', J: '#699cff', L: '#ffad5c'
  };
  const SHAPES = {
    I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
    J: [[1,0,0],[1,1,1],[0,0,0]],
    L: [[0,0,1],[1,1,1],[0,0,0]],
    O: [[1,1],[1,1]],
    S: [[0,1,1],[1,1,0],[0,0,0]],
    T: [[0,1,0],[1,1,1],[0,0,0]],
    Z: [[1,1,0],[0,1,1],[0,0,0]]
  };
  const TYPES = Object.keys(SHAPES);
  const BEST_KEY = 'neon-tetris-best-v1';
  const $ = id => document.getElementById(id);
  const canvas = $('board');
  const ctx = canvas.getContext('2d');
  const nextCanvas = $('next');
  const nextCtx = nextCanvas.getContext('2d');

  function fitCanvas(canvas, context, width, height) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  fitCanvas(canvas, ctx, COLS * CELL, ROWS * CELL);
  fitCanvas(nextCanvas, nextCtx, 120, 120);

  function loadBest() {
    try {
      const value = Number(localStorage.getItem(BEST_KEY));
      return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
    } catch (_) { return 0; }
  }
  function saveBest() {
    try { localStorage.setItem(BEST_KEY, String(game.best)); } catch (_) {}
  }

  const game = {
    board: [], current: null, next: randomType(),
    score: 0, lines: 0, level: 1, best: loadBest(), newBest: false,
    status: 'ready', dropTimer: 0, lastTime: 0, raf: 0
  };

  function emptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }
  function randomType() {
    return TYPES[Math.floor(Math.random() * TYPES.length)];
  }
  function cloneMatrix(matrix) {
    return matrix.map(row => row.slice());
  }
  function speed() {
    return Math.max(75, 820 - (game.level - 1) * 72);
  }
  function updateHud() {
    $('score').textContent = game.score.toLocaleString();
    $('best').textContent = game.best.toLocaleString();
    $('lines').textContent = game.lines;
    $('level').textContent = game.level;
  }
  function collides(matrix, px, py) {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const x = px + c;
        const y = py + r;
        if (x < 0 || x >= COLS || y >= ROWS) return true;
        if (y >= 0 && game.board[y][x]) return true;
      }
    }
    return false;
  }

  function spawn() {
    const type = game.next;
    game.next = randomType();
    const matrix = cloneMatrix(SHAPES[type]);
    game.current = {
      type, matrix,
      x: Math.floor((COLS - matrix[0].length) / 2),
      y: 0
    };
    drawNext();
    if (collides(matrix, game.current.x, game.current.y)) endGame();
  }

  function move(dx) {
    if (game.status !== 'playing' || !game.current) return false;
    const piece = game.current;
    if (!collides(piece.matrix, piece.x + dx, piece.y)) {
      piece.x += dx;
      return true;
    }
    return false;
  }

  function rotate() {
    if (game.status !== 'playing' || !game.current) return;
    const piece = game.current;
    if (piece.type === 'O') return;
    const rotated = piece.matrix[0].map((_, r) =>
      piece.matrix.map(row => row[r]).reverse()
    );
    const kicks = [[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,-1],[-1,-1],[1,-1]];
    for (const [dx, dy] of kicks) {
      if (!collides(rotated, piece.x + dx, piece.y + dy)) {
        piece.matrix = rotated;
        piece.x += dx;
        piece.y += dy;
        return;
      }
    }
  }

  function addScore(points) {
    const previousBest = game.best;
    game.score += points;
    if (game.score > game.best) {
      game.best = game.score;
      if (previousBest > 0) game.newBest = true;
      saveBest();
    }
    updateHud();
  }

  function clearLines() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (game.board[r].every(Boolean)) {
        game.board.splice(r, 1);
        game.board.unshift(Array(COLS).fill(null));
        cleared++;
        r++;
      }
    }
    if (!cleared) return;
    const values = [0, 100, 300, 500, 800];
    addScore(values[cleared] * game.level);
    game.lines += cleared;
    game.level = Math.floor(game.lines / 10) + 1;
    updateHud();
    const messages = ['', 'LINE CLEAR', 'DOUBLE', 'TRIPLE', 'TETRIS!'];
    const toast = $('clearToast');
    toast.textContent = messages[cleared];
    toast.classList.remove('show');
    void toast.offsetWidth;
    toast.classList.add('show');
    $('announcer').textContent = `${messages[cleared]}. ${cleared} line${cleared > 1 ? 's' : ''}. Score ${game.score}.`;
  }

  function lockPiece() {
    const piece = game.current;
    let aboveTop = false;
    piece.matrix.forEach((row, r) => {
      row.forEach((filled, c) => {
        if (!filled) return;
        const x = piece.x + c;
        const y = piece.y + r;
        if (y < 0) aboveTop = true;
        else if (y < ROWS && x >= 0 && x < COLS) game.board[y][x] = piece.type;
      });
    });
    if (aboveTop) {
      endGame();
      return;
    }
    clearLines();
    spawn();
  }

  function softDrop() {
    if (game.status !== 'playing' || !game.current) return;
    const piece = game.current;
    if (!collides(piece.matrix, piece.x, piece.y + 1)) {
      piece.y++;
      addScore(1);
    }
    game.dropTimer = 0;
  }

  function hardDrop() {
    if (game.status !== 'playing' || !game.current) return;
    const piece = game.current;
    let distance = 0;
    while (!collides(piece.matrix, piece.x, piece.y + 1)) {
      piece.y++;
      distance++;
    }
    addScore(distance * 2);
    game.dropTimer = 0;
    lockPiece();
  }

  function gravityStep() {
    if (!game.current) return;
    const piece = game.current;
    if (!collides(piece.matrix, piece.x, piece.y + 1)) piece.y++;
    else lockPiece();
  }
  function setStatus(status) {
    game.status = status;
    const labels = { ready: 'Ready', playing: 'In play', paused: 'Paused', over: 'Game over' };
    $('statusText').textContent = labels[status];
    $('statusPill').dataset.state = status;
    $('pauseButton').textContent = status === 'paused' ? 'Resume' : 'Pause';
    $('pauseButton').disabled = status !== 'playing' && status !== 'paused';
    $('pauseButton').setAttribute('aria-label', status === 'paused' ? 'Resume game' : 'Pause game');
  }

  function showOverlay(eyebrow, title, text, button) {
    $('overlayEyebrow').textContent = eyebrow;
    $('overlayTitle').textContent = title;
    $('overlayText').textContent = text;
    $('overlayButton').textContent = button;
    $('overlay').hidden = false;
  }
  function hideOverlay() { $('overlay').hidden = true; }

  function resetWorld() {
    game.board = emptyBoard();
    game.score = 0;
    game.lines = 0;
    game.level = 1;
    game.newBest = false;
    game.dropTimer = 0;
    game.current = null;
    game.next = randomType();
    $('clearToast').classList.remove('show');
    updateHud();
  }

  function startGame() {
    if (game.status === 'playing') return;
    if (game.status === 'paused') {
      setStatus('playing');
      hideOverlay();
      game.lastTime = performance.now();
      return;
    }
    resetWorld();
    setStatus('playing');
    hideOverlay();
    spawn();
    game.lastTime = performance.now();
    $('announcer').textContent = 'Game started';
  }

  function restartGame() {
    resetWorld();
    setStatus('playing');
    hideOverlay();
    spawn();
    game.lastTime = performance.now();
    $('announcer').textContent = 'Game restarted';
  }

  function togglePause() {
    if (game.status === 'playing') {
      setStatus('paused');
      showOverlay('PAUSED', 'Take a breath.', 'Your stack is right where you left it.', 'Resume game');
      $('announcer').textContent = 'Game paused';
    } else if (game.status === 'paused') {
      startGame();
      $('announcer').textContent = 'Game resumed';
    }
  }

  function endGame() {
    setStatus('over');
    game.current = null;
    const isBest = game.newBest;
    showOverlay('GAME OVER', 'The stack wins this round.',
      `Score ${game.score.toLocaleString()} · ${game.lines} lines${isBest ? ' · New best!' : ''}`,
      'Play again');
    $('announcer').textContent = `Game over. Score ${game.score}.`;
  }

  function frame(time) {
    if (game.status === 'playing') {
      const delta = Math.min(time - game.lastTime, 100);
      game.lastTime = time;
      game.dropTimer += delta;
      if (game.dropTimer >= speed()) {
        game.dropTimer = 0;
        gravityStep();
      }
    }
    draw();
    game.raf = requestAnimationFrame(frame);
  }
  function roundedRect(context, x, y, width, height, radius) {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
  }

  function drawCell(context, x, y, size, type, alpha = 1) {
    if (!type) return;
    const color = COLORS[type];
    const gap = Math.max(1, size * .055);
    const px = x + gap;
    const py = y + gap;
    const side = size - gap * 2;
    context.save();
    context.globalAlpha = alpha;
    context.shadowColor = color;
    context.shadowBlur = alpha < .3 ? 0 : size * .22;
    roundedRect(context, px, py, side, side, size * .16);
    context.fillStyle = color;
    context.fill();
    context.shadowBlur = 0;
    const shine = context.createLinearGradient(px, py, px, py + side);
    shine.addColorStop(0, 'rgba(255,255,255,.38)');
    shine.addColorStop(.45, 'rgba(255,255,255,.05)');
    shine.addColorStop(1, 'rgba(0,0,0,.22)');
    roundedRect(context, px + 1, py + 1, side - 2, side - 2, size * .13);
    context.fillStyle = shine;
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,.25)';
    context.lineWidth = 1;
    context.stroke();
    context.restore();
  }

  function drawGrid() {
    ctx.fillStyle = '#0a151e';
    ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);
    const glow = ctx.createRadialGradient(150, 260, 20, 150, 300, 390);
    glow.addColorStop(0, 'rgba(42,91,102,.14)');
    glow.addColorStop(1, 'rgba(3,9,14,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 300, 600);
    ctx.strokeStyle = 'rgba(141,184,197,.075)';
    ctx.lineWidth = 1;
    for (let c = 1; c < COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(c * CELL + .5, 0);
      ctx.lineTo(c * CELL + .5, ROWS * CELL);
      ctx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * CELL + .5);
      ctx.lineTo(COLS * CELL, r * CELL + .5);
      ctx.stroke();
    }
  }

  function ghostY() {
    const piece = game.current;
    if (!piece) return 0;
    let y = piece.y;
    while (!collides(piece.matrix, piece.x, y + 1)) y++;
    return y;
  }

  function draw() {
    drawGrid();
    game.board.forEach((row, r) => row.forEach((type, c) => {
      if (type) drawCell(ctx, c * CELL, r * CELL, CELL, type);
    }));
    const piece = game.current;
    if (piece && game.status !== 'over') {
      const ghost = ghostY();
      piece.matrix.forEach((row, r) => row.forEach((filled, c) => {
        if (filled && ghost + r >= 0) {
          drawCell(ctx, (piece.x + c) * CELL, (ghost + r) * CELL, CELL, piece.type, .17);
        }
      }));
      piece.matrix.forEach((row, r) => row.forEach((filled, c) => {
        if (filled && piece.y + r >= 0) {
          drawCell(ctx, (piece.x + c) * CELL, (piece.y + r) * CELL, CELL, piece.type);
        }
      }));
    }
  }

  function drawNext() {
    nextCtx.clearRect(0, 0, 120, 120);
    const matrix = SHAPES[game.next];
    let minR = 4, maxR = -1, minC = 4, maxC = -1;
    matrix.forEach((row, r) => row.forEach((value, c) => {
      if (value) {
        minR = Math.min(minR, r); maxR = Math.max(maxR, r);
        minC = Math.min(minC, c); maxC = Math.max(maxC, c);
      }
    }));
    const size = 24;
    const width = (maxC - minC + 1) * size;
    const height = (maxR - minR + 1) * size;
    const x = (120 - width) / 2 - minC * size;
    const y = (120 - height) / 2 - minR * size;
    matrix.forEach((row, r) => row.forEach((filled, c) => {
      if (filled) drawCell(nextCtx, x + c * size, y + r * size, size, game.next);
    }));
  }
  const KEY_ACTIONS = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'rotate',
    Space: 'drop', KeyP: 'pause', KeyR: 'restart', Enter: 'start'
  };
  const held = new Set();
  let dasTimer = 0;
  let arrTimer = 0;

  function perform(action) {
    if (action === 'left') move(-1);
    else if (action === 'right') move(1);
    else if (action === 'down') softDrop();
    else if (action === 'rotate') rotate();
    else if (action === 'drop') hardDrop();
    else if (action === 'pause') togglePause();
    else if (action === 'restart') restartGame();
    else if (action === 'start') {
      if (game.status === 'ready' || game.status === 'over') startGame();
      else if (game.status === 'paused') startGame();
    }
  }

  document.addEventListener('keydown', event => {
    const action = KEY_ACTIONS[event.code];
    if (!action) return;
    event.preventDefault();
    if (event.repeat) {
      if (action === 'down') perform('down');
      return;
    }
    if (action === 'start' && game.status === 'playing') return;
    if (['left', 'right', 'down'].includes(action)) held.add(action);
    perform(action);
  });
  document.addEventListener('keyup', event => {
    const action = KEY_ACTIONS[event.code];
    if (action) held.delete(action);
  });
  window.addEventListener('blur', () => held.clear());

  function repeatHorizontal(time) {
    if (game.status === 'playing' && !eventButtons.size) {
      const direction = held.has('left') ? 'left' : held.has('right') ? 'right' : null;
      if (direction) {
        if (!dasTimer) dasTimer = time;
        if (time - dasTimer > 155) {
          if (!arrTimer || time - arrTimer > 42) {
            perform(direction);
            arrTimer = time;
          }
        }
      } else { dasTimer = 0; arrTimer = 0; }
    } else { dasTimer = 0; arrTimer = 0; }
    requestAnimationFrame(repeatHorizontal);
  }
  requestAnimationFrame(repeatHorizontal);

  const eventButtons = new Set();
  document.querySelectorAll('[data-action]').forEach(button => {
    let activePointer = null;
    let touchDelay = 0;
    let touchRepeat = 0;
    function release() {
      activePointer = null;
      clearTimeout(touchDelay);
      clearInterval(touchRepeat);
      eventButtons.delete(button);
    }
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      activePointer = event.pointerId;
      eventButtons.add(button);
      const action = button.dataset.action;
      perform(action);
      if (['left', 'right', 'down'].includes(action)) {
        touchDelay = setTimeout(() => {
          touchRepeat = setInterval(() => perform(action), action === 'down' ? 45 : 70);
        }, 220);
      }
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', event => event.preventDefault());
  });

  $('overlayButton').addEventListener('click', () => {
    if (game.status === 'paused') startGame();
    else if (game.status === 'over') restartGame();
    else startGame();
  });
  $('pauseButton').addEventListener('click', togglePause);
  $('restartButton').addEventListener('click', restartGame);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.status === 'playing') togglePause();
  });

  resetWorld();
  setStatus('ready');
  showOverlay('READY', 'Stack something great.', 'Clear lines and chase your best score.', 'Start game');
  drawNext();
  game.raf = requestAnimationFrame(frame);
})();
