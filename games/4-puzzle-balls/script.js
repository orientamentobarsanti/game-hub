const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const restartBtn = document.getElementById('restart-btn');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMsg = document.getElementById('overlay-msg');
const overlayBtn = document.getElementById('overlay-btn');

const BUBBLE_RADIUS = 18;
const SIDE_MARGIN = 10;
const GRID_ROWS = 12;
const GRID_COLS = 10;
const COLORS = ['#ff2a4b', '#00ffcc', '#ffcc00', '#ab47bc', '#29b6f6'];

let grid = [];
let currentBubble = null;
let nextBubble = null;
let aimAngle = -Math.PI / 2;
let score = 0;
let level = 1;
let gameOver = false;
let shooting = false;
let shotBubble = null;
let isAiming = false;

class Bubble {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.vx = 0;
    this.vy = 0;
  }

  draw() {
    ctx.beginPath();
    ctx.arc(this.x, this.y, BUBBLE_RADIUS - 1, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(this.x - 4, this.y - 4, 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fill();
  }
}

function initGame() {
  score = 0;
  level = 1;
  gameOver = false;
  shooting = false;
  shotBubble = null;
  isAiming = false;
  scoreEl.textContent = score;
  levelEl.textContent = level;
  overlay.classList.add('hidden');

  grid = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    grid[r] = new Array(GRID_COLS).fill(null);
  }

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < (r % 2 === 0 ? GRID_COLS : GRID_COLS - 1); c++) {
      const color = COLORS[Math.floor(Math.random() * COLORS.length)];
      const pos = getBubbleCenter(r, c);
      grid[r][c] = new Bubble(pos.x, pos.y, color);
    } 
  }

  spawnBubbles();
  requestAnimationFrame(gameLoop);
}

function getRandomColor() {
  const activeColors = new Set();
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (grid[r][c]) activeColors.add(grid[r][c].color);
    }
  }
  const avail = Array.from(activeColors);
  if (avail.length === 0) return COLORS[Math.floor(Math.random() * COLORS.length)];
  return avail[Math.floor(Math.random() * avail.length)];
}

function spawnBubbles() {
  if (!nextBubble) {
    nextBubble = new Bubble(canvas.width / 2 + 70, canvas.height - 35, getRandomColor());
  }
  currentBubble = new Bubble(canvas.width / 2, canvas.height - 35, nextBubble.color);
  nextBubble = new Bubble(canvas.width / 2 + 70, canvas.height - 35, getRandomColor());
}

function getBubbleCenter(row, col) {
  const offset = (row % 2 === 1) ? BUBBLE_RADIUS : 0;
  const x = SIDE_MARGIN + BUBBLE_RADIUS + col * (BUBBLE_RADIUS * 2) + offset;
  const y = SIDE_MARGIN + BUBBLE_RADIUS + row * (BUBBLE_RADIUS * 1.732);
  return { x, y };
}

function getGridCoords(x, y) {
  let closestRow = Math.round((y - SIDE_MARGIN - BUBBLE_RADIUS) / (BUBBLE_RADIUS * 1.732));
  closestRow = Math.max(0, Math.min(GRID_ROWS - 1, closestRow));
  const offset = (closestRow % 2 === 1) ? BUBBLE_RADIUS : 0;
  let closestCol = Math.round((x - SIDE_MARGIN - BUBBLE_RADIUS - offset) / (BUBBLE_RADIUS * 2));
  const maxCol = (closestRow % 2 === 1) ? GRID_COLS - 2 : GRID_COLS - 1;
  closestCol = Math.max(0, Math.min(maxCol, closestCol));
  return { row: closestRow, col: closestCol };
}

function updateAim(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const mouseX = (clientX - rect.left) * scaleX;
  const mouseY = (clientY - rect.top) * scaleY;
  const dx = mouseX - (canvas.width / 2);
  const dy = mouseY - (canvas.height - 35);
  if (dy < -10) {
    aimAngle = Math.atan2(dy, dx);
  }
}

function shootCurrentBubble() {
  if (shooting || gameOver || !currentBubble) return;
  shooting = true;
  const speed = 14;
  shotBubble = currentBubble;
  shotBubble.vx = Math.cos(aimAngle) * speed;
  shotBubble.vy = Math.sin(aimAngle) * speed;
  currentBubble = null;
}

canvas.addEventListener('mousemove', (e) => {
  updateAim(e.clientX, e.clientY);
});

canvas.addEventListener('click', () => {
  shootCurrentBubble();
});

canvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  isAiming = true;
  if (e.touches.length > 0) {
    updateAim(e.touches[0].clientX, e.touches[0].clientY);
  }
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  if (e.touches.length > 0) {
    updateAim(e.touches[0].clientX, e.touches[0].clientY);
  }
}, { passive: false });

canvas.addEventListener('touchend', (e) => {
  e.preventDefault();
  if (isAiming) {
    isAiming = false;
    shootCurrentBubble();
  }
}, { passive: false });

function update() {
  if (shooting && shotBubble) {
    shotBubble.x += shotBubble.vx;
    shotBubble.y += shotBubble.vy;

    const minX = SIDE_MARGIN + BUBBLE_RADIUS;
    const maxX = canvas.width - SIDE_MARGIN - BUBBLE_RADIUS;

    if (shotBubble.x <= minX || shotBubble.x >= maxX) {
      shotBubble.vx *= -1;
      shotBubble.x = Math.max(minX, Math.min(maxX, shotBubble.x));
    }

    if (shotBubble.y - BUBBLE_RADIUS <= SIDE_MARGIN || checkCollision(shotBubble)) {
      snapBubble(shotBubble);
      shooting = false;
      shotBubble = null;
      spawnBubbles();
    }
  }
}

function checkCollision(b) {
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (grid[r][c]) {
        const target = grid[r][c];
        const dist = Math.hypot(b.x - target.x, b.y - target.y);
        if (dist < BUBBLE_RADIUS * 1.8) {
          return true;
        }
      }
    }
  }
  return false;
}

function snapBubble(b) {
  const coords = getGridCoords(b.x, b.y);
  let { row, col } = coords;
  if (grid[row][col]) {
    const neighbors = getNeighbors(row, col);
    const empty = neighbors.filter(n => !grid[n.row][n.col]);
    if (empty.length > 0) {
      empty.sort((a, bPos) => {
        const pA = getBubbleCenter(a.row, a.col);
        const pB = getBubbleCenter(bPos.row, bPos.col);
        return Math.hypot(b.x - pA.x, b.y - pA.y) - Math.hypot(b.x - pB.x, b.y - pB.y);
      });
      row = empty[0].row;
      col = empty[0].col;
    }
  }
  const pos = getBubbleCenter(row, col);
  b.x = pos.x;
  b.y = pos.y;
  grid[row][col] = b;

  const cluster = getCluster(row, col, b.color);
  if (cluster.length >= 3) {
    cluster.forEach(p => grid[p.row][p.col] = null);
    score += cluster.length * 10;
    scoreEl.textContent = score;
    removeFloatingBubbles();
  }

  if (row >= GRID_ROWS - 2) {
    endGame(false);
  }
}

function getNeighbors(row, col) {
  const isOdd = row % 2 === 1;
  const offsets = isOdd
    ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]]
    : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
  
  const results = [];
  for (const [dr, dc] of offsets) {
    const nr = row + dr;
    const nc = col + dc;
    const maxCol = (nr % 2 === 1) ? GRID_COLS - 2 : GRID_COLS - 1;
    if (nr >= 0 && nr < GRID_ROWS && nc >= 0 && nc <= maxCol) {
      results.push({ row: nr, col: nc });
    }
  }
  return results;
}

function getCluster(r, c, color) {
  const cluster = [];
  const visited = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(false));
  const queue = [{ row: r, col: c }];
  visited[r][c] = true;

  while (queue.length > 0) {
    const curr = queue.shift();
    cluster.push(curr);
    for (const n of getNeighbors(curr.row, curr.col)) {
      if (!visited[n.row][n.col] && grid[n.row][n.col] && grid[n.row][n.col].color === color) {
        visited[n.row][n.col] = true;
        queue.push(n);
      }
    }
  }
  return cluster;
}

function removeFloatingBubbles() {
  const connected = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(false));
  const queue = [];

  for (let c = 0; c < GRID_COLS; c++) {
    if (grid[0][c]) {
      connected[0][c] = true;
      queue.push({ row: 0, col: c });
    }
  }

  while (queue.length > 0) {
    const curr = queue.shift();
    for (const n of getNeighbors(curr.row, curr.col)) {
      if (!connected[n.row][n.col] && grid[n.row][n.col]) {
        connected[n.row][n.col] = true;
        queue.push(n);
      }
    }
  }

  let dropped = 0;
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (grid[r][c] && !connected[r][c]) {
        grid[r][c] = null;
        dropped++;
      }
    }
  }
  if (dropped > 0) {
    score += dropped * 20;
    scoreEl.textContent = score;
  }
}

function endGame(isWin) {
  gameOver = true;
  overlayTitle.textContent = isWin ? 'VITTORIA!' : 'GAME OVER';
  overlayMsg.textContent = isWin ? `Hai completato il livello! Punti: ${score}` : `Punteggio finale: ${score}`;
  overlay.classList.remove('hidden');
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (grid[r][c]) grid[r][c].draw();
    }
  }

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height - 35);
  ctx.rotate(aimAngle);
  ctx.strokeStyle = 'rgba(255, 42, 75, 0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(200, 0);
  ctx.stroke();
  ctx.restore();

  if (currentBubble) currentBubble.draw();
  if (nextBubble) nextBubble.draw();
  if (shotBubble) shotBubble.draw();
}

function gameLoop() {
  update();
  draw();
  if (!gameOver) {
    requestAnimationFrame(gameLoop);
  }
}

restartBtn.addEventListener('click', initGame);
overlayBtn.addEventListener('click', initGame);

initGame();