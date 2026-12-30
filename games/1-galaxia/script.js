const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMsg = document.getElementById('overlay-msg');
const startBtn = document.getElementById('start-btn');
const btnLeft = document.getElementById('btn-left');
const btnRight = document.getElementById('btn-right');
const btnFire = document.getElementById('btn-fire');

let gameRunning = false;
let score = 0;
let lives = 3;
let lastShot = 0;
let enemyDir = 1;
let enemyStepTimer = 0;

const player = {
  x: 200,
  y: 350,
  width: 24,
  height: 20,
  speed: 4.5
};

let bullets = [];
let enemyBullets = [];
let enemies = [];
let particles = [];
let stars = [];

const keys = { left: false, right: false, fire: false };

function initStars() {
  stars = [];
  for (let i = 0; i < 40; i++) {
    stars.push({
      x: Math.random() * 400,
      y: Math.random() * 400,
      speed: 0.5 + Math.random() * 1.5,
      size: Math.random() * 2
    });
  }
}

function spawnEnemies() {
  enemies = [];
  const rows = 3;
  const cols = 7;
  const startX = 35;
  const startY = 40;
  const spacingX = 48;
  const spacingY = 32;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      enemies.push({
        x: startX + c * spacingX,
        y: startY + r * spacingY,
        width: 24,
        height: 18,
        alive: true,
        type: r === 0 ? 'commander' : (r === 1 ? 'butterfly' : 'bee')
      });
    }
  }
}

function initGame() {
  score = 0;
  lives = 3;
  scoreEl.textContent = score;
  livesEl.textContent = lives;
  bullets = [];
  enemyBullets = [];
  particles = [];
  player.x = 200 - player.width / 2;
  enemyDir = 1;
  initStars();
  spawnEnemies();
}

function triggerExplosion(x, y, color) {
  for (let i = 0; i < 12; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 4,
      vy: (Math.random() - 0.5) * 4,
      life: 20,
      color
    });
  }
}

function firePlayerBullet() {
  const now = Date.now();
  if (now - lastShot > 220 && gameRunning) {
    bullets.push({
      x: player.x + player.width / 2 - 2,
      y: player.y,
      width: 4,
      height: 10,
      speed: 7
    });
    lastShot = now;
  }
}

function enemyShoot() {
  const activeEnemies = enemies.filter(e => e.alive);
  if (activeEnemies.length === 0) return;

  // Chance for random active enemy to shoot
  if (Math.random() < 0.03 + (21 - activeEnemies.length) * 0.002) {
    const shooter = activeEnemies[Math.floor(Math.random() * activeEnemies.length)];
    enemyBullets.push({
      x: shooter.x + shooter.width / 2 - 2,
      y: shooter.y + shooter.height,
      width: 4,
      height: 9,
      speed: 3.5
    });
  }
}

function update() {
  if (!gameRunning) return;

  // Update Stars
  stars.forEach(s => {
    s.y += s.speed;
    if (s.y > 400) s.y = 0;
  });

  // Move Player
  if (keys.left && player.x > 10) player.x -= player.speed;
  if (keys.right && player.x < 400 - player.width - 10) player.x += player.speed;
  if (keys.fire) firePlayerBullet();

  // Move Player Bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    bullets[i].y -= bullets[i].speed;
    if (bullets[i].y < -10) {
      bullets.splice(i, 1);
      continue;
    }

    // Player Bullet Collision with Enemies
    for (let j = 0; j < enemies.length; j++) {
      const en = enemies[j];
      if (en.alive && bullets[i] &&
          bullets[i].x < en.x + en.width &&
          bullets[i].x + bullets[i].width > en.x &&
          bullets[i].y < en.y + en.height &&
          bullets[i].y + bullets[i].height > en.y) {
        en.alive = false;
        triggerExplosion(en.x + en.width / 2, en.y + en.height / 2, '#60a5fa');
        bullets.splice(i, 1);
        score += en.type === 'commander' ? 150 : (en.type === 'butterfly' ? 100 : 50);
        scoreEl.textContent = score;
        break;
      }
    }
  }

  // Move Enemies (side to side)
  enemyStepTimer++;
  let hitEdge = false;
  if (enemyStepTimer > 25) {
    enemyStepTimer = 0;
    const activeEnemies = enemies.filter(e => e.alive);
    activeEnemies.forEach(e => {
      if ((e.x > 360 && enemyDir > 0) || (e.x < 15 && enemyDir < 0)) {
        hitEdge = true;
      }
    });

    if (hitEdge) {
      enemyDir *= -1;
      activeEnemies.forEach(e => e.y += 8);
    } else {
      activeEnemies.forEach(e => e.x += enemyDir * 10);
    }
  }

  // Enemy Firing Logic
  enemyShoot();

  // Move Enemy Bullets
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const eb = enemyBullets[i];
    eb.y += eb.speed;

    // Out of bounds
    if (eb.y > 410) {
      enemyBullets.splice(i, 1);
      continue;
    }

    // Enemy Bullet Collision with Player
    if (eb.x < player.x + player.width &&
        eb.x + eb.width > player.x &&
        eb.y < player.y + player.height &&
        eb.y + eb.height > player.y) {
      triggerExplosion(player.x + player.width / 2, player.y + player.height / 2, '#ef4444');
      enemyBullets.splice(i, 1);
      lives--;
      livesEl.textContent = lives;

      if (lives <= 0) {
        gameOver(false);
      }
      break;
    }
  }

  // Enemy Collision with Player directly
  enemies.forEach(en => {
    if (en.alive && en.y + en.height >= player.y) {
      gameOver(false);
    }
  });

  // Respawn new wave if clear
  if (enemies.every(e => !e.alive)) {
    spawnEnemies();
  }

  // Update Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function gameOver(won) {
  gameRunning = false;
  overlayTitle.textContent = won ? "VITTORIA COMPLETA" : "VASCETTO DISTRUTTO";
  overlayMsg.textContent = won ? "Hai respinto la minaccia aliena!" : "Sei stato annientato dal fuoco nemico.";
  startBtn.textContent = "RIROVA BATTAGLIA";
  overlay.style.display = 'flex';
}

function render() {
  ctx.fillStyle = '#030712';
  ctx.fillRect(0, 0, 400, 400);

  // Draw Stars
  ctx.fillStyle = '#ffffff';
  stars.forEach(s => {
    ctx.globalAlpha = 0.6;
    ctx.fillRect(s.x, s.y, s.size, s.size);
  });
  ctx.globalAlpha = 1.0;

  // Draw Player Ship (Galaga style vector polygon)
  if (gameRunning || lives > 0) {
    ctx.fillStyle = '#3b82f6';
    ctx.beginPath();
    ctx.moveTo(player.x + player.width / 2, player.y);
    ctx.lineTo(player.x + player.width, player.y + player.height);
    ctx.lineTo(player.x, player.y + player.height);
    ctx.closePath();
    ctx.fill();

    // Cockpit
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(player.x + player.width / 2 - 2, player.y + 6, 4, 6);
  }

  // Draw Player Bullets
  ctx.fillStyle = '#f59e0b';
  bullets.forEach(b => {
    ctx.fillRect(b.x, b.y, b.width, b.height);
  });

  // Draw Enemy Bullets
  ctx.fillStyle = '#ef4444';
  enemyBullets.forEach(eb => {
    ctx.fillRect(eb.x, eb.y, eb.width, eb.height);
  });

  // Draw Enemies
  enemies.forEach(en => {
    if (en.alive) {
      if (en.type === 'commander') ctx.fillStyle = '#ef4444';
      else if (en.type === 'butterfly') ctx.fillStyle = '#ec4899';
      else ctx.fillStyle = '#10b981';

      ctx.fillRect(en.x, en.y, en.width, en.height);
      // Eye detail
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(en.x + 4, en.y + 4, 4, 4);
      ctx.fillRect(en.x + en.width - 8, en.y + 4, 4, 4);
    }
  });

  // Draw Particles
  particles.forEach(p => {
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 3, 3);
  });
}

function loop() {
  update();
  render();
  requestAnimationFrame(loop);
}

function setupCanvas() {
  canvas.width = 400;
  canvas.height = 400;
}

window.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
  if (e.key === ' ' || e.key === 'ArrowUp') {
    keys.fire = true;
    firePlayerBullet();
  }
});

window.addEventListener('keyup', e => {
  if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
  if (e.key === ' ' || e.key === 'ArrowUp') keys.fire = false;
});

// Touch & Mobile button controls
const bindBtn = (el, key) => {
  const onDown = (e) => { e.preventDefault(); keys[key] = true; if (key === 'fire') firePlayerBullet(); };
  const onUp = (e) => { e.preventDefault(); keys[key] = false; };
  el.addEventListener('mousedown', onDown);
  el.addEventListener('mouseup', onUp);
  el.addEventListener('touchstart', onDown);
  el.addEventListener('touchend', onUp);
};

bindBtn(btnLeft, 'left');
bindBtn(btnRight, 'right');
bindBtn(btnFire, 'fire');

startBtn.addEventListener('click', () => {
  overlay.style.display = 'none';
  initGame();
  gameRunning = true;
});

setupCanvas();
initStars();
requestAnimationFrame(loop);