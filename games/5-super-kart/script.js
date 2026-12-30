const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const posEl = document.getElementById('position');
const lapEl = document.getElementById('lap');
const restartBtn = document.getElementById('restart-btn');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMsg = document.getElementById('overlay-msg');
const overlayBtn = document.getElementById('overlay-btn');

let keys = {};
let player, opponents, track, gameRunning, currentLap, totalLaps;

class Kart {
  constructor(x, y, color, isPlayer = false, speedMult = 1.0) {
    this.x = x;
    this.y = y;
    this.angle = -Math.PI / 2;
    this.speed = 0;
    this.maxSpeed = 4.5 * speedMult;
    this.accel = 0.1;
    this.friction = 0.05;
    this.color = color;
    this.isPlayer = isPlayer;
    this.waypointIndex = 0;
    this.laps = 1;
  }

  update() {
    if (this.isPlayer) {
      if (keys['ArrowUp'] || keys['KeyW']) {
        this.speed = Math.min(this.speed + this.accel, this.maxSpeed);
      } else if (keys['ArrowDown'] || keys['KeyS']) {
        this.speed = Math.max(this.speed - this.accel, -this.maxSpeed / 2);
      } else {
        this.speed += this.speed > 0 ? -this.friction : (this.speed < 0 ? this.friction : 0);
      }

      if (keys['ArrowLeft'] || keys['KeyA']) {
        this.angle -= 0.05 * (this.speed / this.maxSpeed);
      }
      if (keys['ArrowRight'] || keys['KeyD']) {
        this.angle += 0.05 * (this.speed / this.maxSpeed);
      }
    } else {
      const target = track.waypoints[this.waypointIndex];
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const targetAngle = Math.atan2(dy, dx);

      let angleDiff = targetAngle - this.angle;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      this.angle += Math.max(-0.04, Math.min(0.04, angleDiff));

      this.speed = this.maxSpeed * 0.85;

      if (Math.hypot(dx, dy) < 40) {
        this.waypointIndex = (this.waypointIndex + 1) % track.waypoints.length;
        if (this.waypointIndex === 0) this.laps++;
      }
    }

    this.x += Math.cos(this.angle) * this.speed;
    this.y += Math.sin(this.angle) * this.speed;

    const centerDist = Math.hypot(this.x - track.centerX, this.y - track.centerY);
    if (centerDist < track.innerRadius || centerDist > track.outerRadius) {
      this.speed *= 0.5;
    }
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#000';
    ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(3, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#111';
    ctx.fillRect(-12, -16, 6, 6);
    ctx.fillRect(6, -16, 6, 6);
    ctx.fillRect(-12, 10, 6, 6);
    ctx.fillRect(6, 10, 6, 6);

    ctx.restore();
  }
}

class Track {
  constructor() {
    this.centerX = canvas.width / 2;
    this.centerY = canvas.height / 2;
    this.innerRadius = 110;
    this.outerRadius = 180;
    this.waypoints = [
      { x: canvas.width / 2, y: canvas.height / 2 - 145 },
      { x: canvas.width / 2 + 120, y: canvas.height / 2 - 100 },
      { x: canvas.width / 2 + 145, y: canvas.height / 2 },
      { x: canvas.width / 2 + 120, y: canvas.height / 2 + 120 },
      { x: canvas.width / 2, y: canvas.height / 2 + 150 },
      { x: canvas.width / 2 - 120, y: canvas.height / 2 + 120 },
      { x: canvas.width / 2 - 145, y: canvas.height / 2 },
      { x: canvas.width / 2 - 120, y: canvas.height / 2 - 100 }
    ];
  }

  draw() {
    ctx.fillStyle = '#2e7d32';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#555';
    ctx.beginPath();
    ctx.arc(this.centerX, this.centerY, this.outerRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.arc(this.centerX, this.centerY, this.innerRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.arc(this.centerX, this.centerY, (this.innerRadius + this.outerRadius) / 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#ffeb3b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(this.centerX - 35, this.centerY - this.outerRadius);
    ctx.lineTo(this.centerX - 35, this.centerY - this.innerRadius);
    ctx.stroke();
  }
}

function initGame() {
  gameRunning = true;
  currentLap = 1;
  totalLaps = 3;
  track = new Track();

  player = new Kart(track.centerX - 15, track.centerY - 145, '#ff2a4b', true, 1.0);
  opponents = [
    new Kart(track.centerX + 15, track.centerY - 145, '#00ffcc', false, 0.92),
    new Kart(track.centerX - 15, track.centerY - 125, '#ffcc00', false, 0.88),
    new Kart(track.centerX + 15, track.centerY - 125, '#ab47bc', false, 0.85)
  ];

  overlay.classList.add('hidden');
  requestAnimationFrame(gameLoop);
}

function update() {
  if (!gameRunning) return;

  player.update();
  opponents.forEach(o => o.update());

  const startLineY = track.centerY - 145;
  const startLineXMin = track.centerX - 35;
  const startLineXMax = track.centerX;

  if (player.y < startLineY && player.y + player.speed >= startLineY && player.x >= startLineXMin && player.x <= startLineXMax) {
    if (player.laps < totalLaps) {
      player.laps++;
    } else {
      endGame(true);
    }
  }

  lapEl.textContent = `${Math.min(player.laps, totalLaps)}/${totalLaps}`;

  const allKarts = [player, ...opponents];
  allKarts.sort((a, b) => (b.laps * 1000 + b.waypointIndex * 50) - (a.laps * 1000 + a.waypointIndex * 50));
  const playerRank = allKarts.indexOf(player) + 1;
  posEl.textContent = `${playerRank}/4`;
}

function draw() {
  ctx.save();

  const camX = canvas.width / 2 - player.x;
  const camY = canvas.height / 2 - player.y;

  ctx.translate(camX, camY);

  track.draw();
  opponents.forEach(o => o.draw());
  player.draw();

  ctx.restore();
}

function gameLoop() {
  update();
  draw();
  if (gameRunning) {
    requestAnimationFrame(gameLoop);
  }
}

function endGame(isWin) {
  gameRunning = false;
  overlayTitle.textContent = isWin ? 'VITTORIA!' : 'FINE GARA';
  overlayMsg.textContent = isWin ? 'Hai conquistato la coppa del Regno dei Funghi!' : 'Gara terminata.';
  overlay.classList.remove('hidden');
}

function bindTouchButton(elementId, keyCode) {
  const btn = document.getElementById(elementId);
  if (!btn) return;

  const startAction = (e) => {
    if (e.cancelable) e.preventDefault();
    keys[keyCode] = true;
    btn.classList.add('active');
  };

  const endAction = (e) => {
    if (e.cancelable) e.preventDefault();
    keys[keyCode] = false;
    btn.classList.remove('active');
  };

  btn.addEventListener('touchstart', startAction, { passive: false });
  btn.addEventListener('touchend', endAction, { passive: false });
  btn.addEventListener('touchcancel', endAction, { passive: false });
  btn.addEventListener('mousedown', startAction);
  btn.addEventListener('mouseup', endAction);
  btn.addEventListener('mouseleave', endAction);
}

bindTouchButton('btn-left', 'ArrowLeft');
bindTouchButton('btn-right', 'ArrowRight');
bindTouchButton('btn-gas', 'ArrowUp');
bindTouchButton('btn-brake', 'ArrowDown');

window.addEventListener('keydown', e => {
  keys[e.code] = true;
});

window.addEventListener('keyup', e => {
  keys[e.code] = false;
});

restartBtn.addEventListener('click', initGame);
overlayBtn.addEventListener('click', initGame);

initGame();