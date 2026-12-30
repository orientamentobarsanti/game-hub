const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const livesEl = document.getElementById('lives');
const scoreEl = document.getElementById('score');
const progressEl = document.getElementById('progress');
const bazookaAmmoEl = document.getElementById('bazooka-ammo');
const muteBtn = document.getElementById('mute-btn');
const gameOverScreen = document.getElementById('game-over-screen');
const endTitleEl = document.getElementById('end-title');
const endDescEl = document.getElementById('end-desc');
const restartBtn = document.getElementById('restart-btn');

const btnLeft = document.getElementById('btn-left');
const btnRight = document.getElementById('btn-right');
const btnJump = document.getElementById('btn-jump');
const btnBazooka = document.getElementById('btn-bazooka');
const btnFire = document.getElementById('btn-fire');

const LEVEL_LENGTH = 3600;
const BASE_H = 360;

// --- Audio 8-bit Web Audio API ---
let audioCtx = null;
let isMuted = false;

function ensureAudio() {
  if (isMuted) return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => { });
  }
  return audioCtx;
}

function playTone(freq, duration, type = 'square', gainVal = 0.05, slideTo = null) {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + duration);
}

function playNoise(duration, gainVal = 0.08, cutoff = 900) {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;
  const bufferSize = Math.floor(ac.sampleRate * duration);
  const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  const src = ac.createBufferSource();
  src.buffer = buffer;

  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, now);

  const gain = ac.createGain();
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start(now);
}

const sfx = {
  shoot: () => playTone(620, 0.06, 'square', 0.035, 220),
  bazooka: () => {
    playTone(210, 0.18, 'sawtooth', 0.06, 65);
    playNoise(0.16, 0.06, 1200);
  },
  explosion: () => {
    playNoise(0.32, 0.11, 650);
    playTone(110, 0.24, 'triangle', 0.06, 36);
  },
  jump: () => playTone(260, 0.09, 'square', 0.03, 520),
  hitPlayer: () => playTone(180, 0.16, 'sawtooth', 0.07, 55),
  pickup: () => {
    playTone(520, 0.07, 'square', 0.04, 780);
    setTimeout(() => playTone(840, 0.09, 'square', 0.04, 1050), 65);
  },
  victory: () => {
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.14, 'square', 0.05), idx * 110);
    });
  },
  gameOver: () => {
    [330, 293, 246, 196].forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.18, 'sawtooth', 0.05), idx * 140);
    });
  }
};

muteBtn?.addEventListener('click', () => {
  isMuted = !isMuted;
  muteBtn.textContent = isMuted ? 'AUDIO: OFF' : 'AUDIO: ON';
  if (!isMuted) ensureAudio();
});

let score = 0;
let lives = 3;
let bazookaAmmo = 5;
let bazookaRegenTimer = 0;
let isGameOver = false;
let isVictory = false;
let cameraX = 0;
let screenShake = 0;
let worldTime = 0;

const keys = { left: false, right: false, jump: false, fire: false };

const player = {
  x: 60,
  y: 0,
  w: 28,
  h: 40,
  vx: 0,
  vy: 0,
  speed: 3.4,
  jumpForce: -9.8,
  grounded: false,
  facing: 1,
  animTime: 0,
  muzzleTimer: 0,
  fireCooldown: 0,
  bazookaCooldown: 0,
  invulnTimer: 0
};

let bullets = [];
let rockets = [];
let enemyBullets = [];
let particles = [];
let shockwaves = [];
let pickups = [];
let crates = [];
let enemies = [];

function createInitialLevel() {
  crates = [
    { x: 520, hp: 3, maxHp: 3, hitFlash: 0 },
    { x: 1380, hp: 3, maxHp: 3, hitFlash: 0 },
    { x: 2340, hp: 4, maxHp: 4, hitFlash: 0 },
    { x: 3100, hp: 4, maxHp: 4, hitFlash: 0 }
  ];

  pickups = [
    { x: 930, type: 'bazooka', collected: false },
    { x: 2040, type: 'bazooka', collected: false },
    { x: 2770, type: 'heal', collected: false }
  ];

  enemies = [
    { x: 420, y: 0, w: 28, h: 40, hp: 3, maxHp: 3, shootTimer: 35, dir: -1, anim: 0, hitFlash: 0, type: 'rifle' },
    { x: 760, y: 0, w: 28, h: 40, hp: 3, maxHp: 3, shootTimer: 10, dir: -1, anim: 1, hitFlash: 0, type: 'rifle' },
    { x: 1080, y: 0, w: 30, h: 42, hp: 5, maxHp: 5, shootTimer: 55, dir: -1, anim: 0, hitFlash: 0, type: 'heavy' },
    { x: 1520, y: 0, w: 28, h: 40, hp: 3, maxHp: 3, shootTimer: 20, dir: -1, anim: 2, hitFlash: 0, type: 'rifle' },
    { x: 1860, y: 0, w: 28, h: 40, hp: 4, maxHp: 4, shootTimer: 40, dir: -1, anim: 0, hitFlash: 0, type: 'heavy' },
    { x: 2220, y: 0, w: 28, h: 40, hp: 3, maxHp: 3, shootTimer: 15, dir: -1, anim: 1, hitFlash: 0, type: 'rifle' },
    { x: 2560, y: 0, w: 30, h: 42, hp: 5, maxHp: 5, shootTimer: 50, dir: -1, anim: 0, hitFlash: 0, type: 'heavy' },
    { x: 2940, y: 0, w: 28, h: 40, hp: 4, maxHp: 4, shootTimer: 25, dir: -1, anim: 2, hitFlash: 0, type: 'rifle' },
    { x: 3340, y: 0, w: 34, h: 46, hp: 8, maxHp: 8, shootTimer: 30, dir: -1, anim: 0, hitFlash: 0, type: 'boss' }
  ];
}

function resize() {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 640;
  const h = canvas.clientHeight || 360;
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
}

function triggerJump() {
  if (isGameOver || isVictory) return;
  if (player.grounded) {
    player.vy = player.jumpForce;
    player.grounded = false;
    sfx.jump();
    spawnDust(player.x + player.w * 0.5, player.y + player.h, 5);
  }
}

window.addEventListener('keydown', e => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    e.preventDefault();
    triggerJump();
  }
  if (e.code === 'KeyF' || e.code === 'KeyJ') {
    keys.fire = true;
    fireBullet();
  }
  if (e.code === 'KeyG' || e.code === 'KeyK' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    e.preventDefault();
    fireBazooka();
  }
});

window.addEventListener('keyup', e => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
  if (e.code === 'KeyF' || e.code === 'KeyJ') keys.fire = false;
});

function clearAllScreenControls() {
  keys.left = false;
  keys.right = false;
  keys.fire = false;
  [btnLeft, btnRight, btnJump, btnBazooka, btnFire].forEach(b => b?.classList.remove('is-pressed'));
}

window.addEventListener('blur', clearAllScreenControls);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearAllScreenControls();
});

function bindScreenControl(btn, action) {
  if (!btn) return;
  const activePointers = new Set();
  let touchFallbackUsed = false;

  const press = e => {
    if (e.cancelable) e.preventDefault();
    ensureAudio();

    if (e.type === 'touchstart') {
      touchFallbackUsed = true;
    } else if (e.pointerType === 'touch' && touchFallbackUsed) {
      return;
    }

    const id = e.pointerId !== undefined ? e.pointerId : 'touch';
    activePointers.add(id);
    btn.classList.add('is-pressed');
    if (btn.setPointerCapture && e.pointerId !== undefined) {
      try { btn.setPointerCapture(e.pointerId); } catch (_) { }
    }

    if (action === 'left') keys.left = true;
    else if (action === 'right') keys.right = true;
    else if (action === 'jump') triggerJump();
    else if (action === 'bazooka') fireBazooka();
    else if (action === 'fire') {
      keys.fire = true;
      fireBullet();
    }
  };

  const release = e => {
    if (e && e.cancelable) e.preventDefault();
    const id = e && e.pointerId !== undefined ? e.pointerId : 'touch';
    activePointers.delete(id);

    if (activePointers.size === 0) {
      btn.classList.remove('is-pressed');
      if (action === 'left') keys.left = false;
      else if (action === 'right') keys.right = false;
      else if (action === 'fire') keys.fire = false;
    }
  };

  if (window.PointerEvent) {
    btn.addEventListener('pointerdown', press, { passive: false });
    btn.addEventListener('pointerup', release, { passive: false });
    btn.addEventListener('pointercancel', release, { passive: false });
    btn.addEventListener('lostpointercapture', release);
  }
  btn.addEventListener('touchstart', press, { passive: false });
  btn.addEventListener('touchend', release, { passive: false });
  btn.addEventListener('touchcancel', release, { passive: false });
  btn.addEventListener('contextmenu', e => e.preventDefault());
}

bindScreenControl(btnLeft, 'left');
bindScreenControl(btnRight, 'right');
bindScreenControl(btnJump, 'jump');
bindScreenControl(btnBazooka, 'bazooka');
bindScreenControl(btnFire, 'fire');

function fireBullet() {
  if (isGameOver || isVictory || player.fireCooldown > 0) return;
  player.fireCooldown = 8;
  player.muzzleTimer = 4;
  sfx.shoot();

  const bx = player.facing > 0 ? player.x + player.w + 4 : player.x - 10;
  const by = player.y + 18;
  bullets.push({
    x: bx,
    y: by,
    vx: player.facing * 9.5,
    w: 11,
    h: 4,
    dmg: 1
  });

  particles.push({
    x: bx,
    y: by + 2,
    vx: player.facing * 1.5,
    vy: (Math.random() - 0.5) * 1.5,
    life: 6,
    maxLife: 6,
    color: '#fde047',
    size: 3
  });
}

function fireBazooka() {
  if (isGameOver || isVictory || player.bazookaCooldown > 0 || bazookaAmmo <= 0) return;
  bazookaAmmo--;
  bazookaAmmoEl.textContent = bazookaAmmo;
  player.bazookaCooldown = 28;
  player.muzzleTimer = 7;
  sfx.bazooka();

  const rx = player.facing > 0 ? player.x + player.w + 6 : player.x - 14;
  const ry = player.y + 16;
  rockets.push({
    x: rx,
    y: ry,
    vx: player.facing * 6.8,
    dir: player.facing,
    w: 16,
    h: 6,
    life: 140
  });

  screenShake = Math.max(screenShake, 4);
}

function detonateRocket(x, y, groundY) {
  sfx.explosion();
  spawnExplosion(x, y, 30);
  shockwaves.push({ x, y, radius: 8, maxRadius: 88, life: 14, maxLife: 14 });

  const blastRadius = 86;

  crates.forEach(c => {
    if (c.hp <= 0) return;
    const cx = c.x + 17;
    const cy = groundY - 17;
    if (Math.hypot(cx - x, cy - y) <= blastRadius) {
      c.hp = 0;
      score += 120;
      scoreEl.textContent = score;
      spawnExplosion(cx, cy, 16);
    }
  });

  enemies.forEach(en => {
    if (en.hp <= 0) return;
    const ex = en.x + en.w / 2;
    const ey = en.y + en.h / 2;
    if (Math.hypot(ex - x, ey - y) <= blastRadius) {
      en.hp -= 5;
      en.hitFlash = 7;
      score += 120;
      if (en.hp <= 0) {
        score += en.type === 'boss' ? 600 : 150;
        spawnExplosion(ex, ey, en.type === 'boss' ? 36 : 20);
      }
      scoreEl.textContent = score;
    }
  });

  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const eb = enemyBullets[i];
    if (Math.hypot(eb.x - x, eb.y - y) <= blastRadius * 0.85) {
      enemyBullets.splice(i, 1);
    }
  }
}

function spawnDust(x, y, count) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 2.4,
      vy: -Math.random() * 1.8,
      life: 14 + Math.random() * 8,
      maxLife: 22,
      color: '#cbd5e1',
      size: 2.5 + Math.random() * 2
    });
  }
}

function spawnExplosion(x, y, count = 16) {
  screenShake = Math.max(screenShake, 8);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 4.5;
    const palette = ['#ef4444', '#f97316', '#fde047', '#475569'];
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.2,
      life: 16 + Math.random() * 16,
      maxLife: 32,
      color: palette[Math.floor(Math.random() * palette.length)],
      size: 2.5 + Math.random() * 4.5
    });
  }
}

function showEndScreen(title, desc) {
  clearAllScreenControls();
  endTitleEl.textContent = title;
  endDescEl.textContent = desc;
  gameOverScreen.classList.remove('hidden');
}

function resetGame() {
  clearAllScreenControls();
  score = 0;
  lives = 3;
  bazookaAmmo = 5;
  bazookaRegenTimer = 0;
  isGameOver = false;
  isVictory = false;
  cameraX = 0;
  screenShake = 0;
  player.x = 60;
  player.y = 0;
  player.vx = 0;
  player.vy = 0;
  player.fireCooldown = 0;
  player.bazookaCooldown = 0;
  player.invulnTimer = 0;
  bullets = [];
  rockets = [];
  enemyBullets = [];
  particles = [];
  shockwaves = [];
  createInitialLevel();
  gameOverScreen.classList.add('hidden');
  livesEl.textContent = lives;
  scoreEl.textContent = score;
  bazookaAmmoEl.textContent = bazookaAmmo;
  progressEl.textContent = '0%';
}

restartBtn?.addEventListener('click', resetGame);
createInitialLevel();

function update() {
  worldTime++;
  if (screenShake > 0) screenShake *= 0.85;
  if (player.fireCooldown > 0) player.fireCooldown--;
  if (player.bazookaCooldown > 0) player.bazookaCooldown--;
  if (player.muzzleTimer > 0) player.muzzleTimer--;
  if (player.invulnTimer > 0) player.invulnTimer--;

  if (isGameOver || isVictory) return;

  if (bazookaAmmo < 2) {
    bazookaRegenTimer++;
    if (bazookaRegenTimer >= 280) {
      bazookaRegenTimer = 0;
      bazookaAmmo++;
      bazookaAmmoEl.textContent = bazookaAmmo;
    }
  } else {
    bazookaRegenTimer = 0;
  }

  if (keys.fire) fireBullet();

  const dpr = window.devicePixelRatio || 1;
  const w = canvas.width / dpr;
  const h = canvas.height / dpr;
  const viewW = (w / h) * BASE_H;
  const groundY = BASE_H - 46;

  if (keys.left) {
    player.vx = -player.speed;
    player.facing = -1;
    player.animTime += 0.24;
  } else if (keys.right) {
    player.vx = player.speed;
    player.facing = 1;
    player.animTime += 0.24;
  } else {
    player.vx = 0;
    player.animTime = 0;
  }

  player.vy += 0.46;
  player.x += player.vx;
  player.y += player.vy;

  crates.forEach(c => {
    if (c.hp <= 0) return;
    if (c.hitFlash > 0) c.hitFlash--;
    const cw = 34;
    const ch = 34;
    const cy = groundY - ch;
    if (player.x < c.x + cw && player.x + player.w > c.x && player.y + player.h > cy) {
      if (player.vx > 0 && player.x + player.w - player.vx <= c.x + 6) {
        player.x = c.x - player.w;
      } else if (player.vx < 0 && player.x - player.vx >= c.x + cw - 6) {
        player.x = c.x + cw;
      }
    }
  });

  pickups.forEach(p => {
    if (p.collected) return;
    const py = groundY - 24;
    if (Math.hypot(player.x + player.w / 2 - (p.x + 10), player.y + player.h / 2 - py) < 28) {
      p.collected = true;
      sfx.pickup();
      if (p.type === 'bazooka') {
        bazookaAmmo = Math.min(9, bazookaAmmo + 4);
        bazookaAmmoEl.textContent = bazookaAmmo;
        score += 100;
      } else if (p.type === 'heal') {
        lives = Math.min(5, lives + 1);
        livesEl.textContent = lives;
        score += 150;
      }
      scoreEl.textContent = score;
    }
  });

  if (player.x < cameraX + 8) player.x = cameraX + 8;
  if (player.x + player.w > LEVEL_LENGTH - 20) player.x = LEVEL_LENGTH - 20 - player.w;

  if (player.y + player.h >= groundY) {
    player.y = groundY - player.h;
    player.vy = 0;
    player.grounded = true;
  }

  const targetCam = player.x - viewW * 0.34 + player.facing * 45;
  const clampedCam = Math.max(0, Math.min(LEVEL_LENGTH - viewW, targetCam));
  if (clampedCam > cameraX) {
    cameraX += (clampedCam - cameraX) * 0.14;
  } else if (clampedCam < cameraX) {
    cameraX += (clampedCam - cameraX) * 0.06;
  }

  const pct = Math.min(100, Math.round((player.x / (LEVEL_LENGTH - 180)) * 100));
  progressEl.textContent = `${pct}%`;

  if (player.x >= LEVEL_LENGTH - 180 && enemies.every(e => e.type !== 'boss' || e.hp <= 0)) {
    isVictory = true;
    score += 500;
    scoreEl.textContent = score;
    sfx.victory();
    showEndScreen('BORGO LIBERATO!', `Missione completata ad Avellino. Punteggio finale: ${score}`);
  }

  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.x += r.vx;
    r.life--;

    particles.push({
      x: r.x - r.dir * 6,
      y: r.y + 2,
      vx: -r.dir * 1.4,
      vy: (Math.random() - 0.5) * 1.2,
      life: 10,
      maxLife: 10,
      color: Math.random() > 0.5 ? '#f97316' : '#cbd5e1',
      size: 3.5
    });

    let exploded = r.life <= 0 || r.x < cameraX - 60 || r.x > cameraX + viewW + 60 || r.y >= groundY - 4;
    if (!exploded) {
      for (const c of crates) {
        if (c.hp > 0 && r.x + r.w > c.x && r.x < c.x + 34 && r.y + r.h > groundY - 34) {
          exploded = true;
          break;
        }
      }
    }
    if (!exploded) {
      for (const en of enemies) {
        if (en.hp > 0 && r.x + r.w > en.x && r.x < en.x + en.w && r.y + r.h > en.y && r.y < en.y + en.h) {
          exploded = true;
          break;
        }
      }
    }

    if (exploded) {
      detonateRocket(r.x + r.w / 2, Math.min(r.y, groundY - 12), groundY);
      rockets.splice(i, 1);
    }
  }

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx;
    if (b.x < cameraX - 40 || b.x > cameraX + viewW + 40) {
      bullets.splice(i, 1);
      continue;
    }

    let hit = false;
    for (const c of crates) {
      if (c.hp <= 0) continue;
      const cw = 34;
      const ch = 34;
      const cy = groundY - ch;
      if (b.x < c.x + cw && b.x + b.w > c.x && b.y < cy + ch && b.y + b.h > cy) {
        c.hp--;
        c.hitFlash = 5;
        hit = true;
        score += 20;
        scoreEl.textContent = score;
        if (c.hp <= 0) {
          sfx.explosion();
          spawnExplosion(c.x + cw / 2, cy + ch / 2, 18);
          score += 100;
          scoreEl.textContent = score;
        } else {
          spawnDust(b.x, b.y, 4);
        }
        break;
      }
    }
    if (hit) {
      bullets.splice(i, 1);
      continue;
    }

    for (let j = enemies.length - 1; j >= 0; j--) {
      const en = enemies[j];
      if (en.hp <= 0) continue;
      if (b.x < en.x + en.w && b.x + b.w > en.x && b.y < en.y + en.h && b.y + b.h > en.y) {
        en.hp -= b.dmg;
        en.hitFlash = 5;
        bullets.splice(i, 1);
        score += 50;
        scoreEl.textContent = score;
        particles.push({ x: b.x, y: b.y, vx: -b.vx * 0.2, vy: -1, life: 7, maxLife: 7, color: '#fde047', size: 3 });

        if (en.hp <= 0) {
          sfx.explosion();
          spawnExplosion(en.x + en.w / 2, en.y + en.h / 2, en.type === 'boss' ? 34 : 18);
          score += en.type === 'boss' ? 600 : 150;
          scoreEl.textContent = score;
        }
        break;
      }
    }
  }

  enemies.forEach(en => {
    if (en.hp <= 0) return;
    en.y = groundY - en.h;
    if (en.hitFlash > 0) en.hitFlash--;

    const dist = Math.abs(player.x - en.x);
    if (dist < viewW * 0.72) {
      en.dir = player.x < en.x ? -1 : 1;
      if (dist > 140) {
        en.x += en.dir * (en.type === 'heavy' ? 0.55 : 0.9);
        en.anim += 0.14;
      }

      en.shootTimer++;
      const interval = en.type === 'boss' ? 52 : en.type === 'heavy' ? 75 : 95;
      if (en.shootTimer >= interval) {
        en.shootTimer = 0;
        const speed = en.type === 'boss' ? 5.6 : 4.4;
        const originX = en.dir > 0 ? en.x + en.w : en.x - 6;
        const originY = en.y + 18;
        const dy = (player.y + 18 - originY) / Math.max(1, dist / speed);

        enemyBullets.push({
          x: originX,
          y: originY,
          vx: en.dir * speed,
          vy: Math.max(-1.6, Math.min(1.6, dy * 0.35)),
          w: en.type === 'boss' ? 9 : 7,
          h: 4,
          color: en.type === 'boss' ? '#fb7185' : '#f87171'
        });

        if (en.type === 'boss') {
          enemyBullets.push({
            x: originX,
            y: originY - 6,
            vx: en.dir * (speed * 0.92),
            vy: -0.9,
            w: 7,
            h: 4,
            color: '#f97316'
          });
        }
      }
    }
  });

  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const eb = enemyBullets[i];
    eb.x += eb.vx;
    eb.y += eb.vy || 0;

    if (eb.x < cameraX - 40 || eb.x > cameraX + viewW + 40 || eb.y > groundY) {
      enemyBullets.splice(i, 1);
      continue;
    }

    if (
      player.invulnTimer <= 0 &&
      eb.x < player.x + player.w - 4 &&
      eb.x + eb.w > player.x + 4 &&
      eb.y < player.y + player.h - 2 &&
      eb.y + eb.h > player.y + 4
    ) {
      enemyBullets.splice(i, 1);
      lives--;
      player.invulnTimer = 65;
      sfx.hitPlayer();
      spawnExplosion(player.x + player.w / 2, player.y + player.h / 2, 10);
      livesEl.textContent = lives;
      if (lives <= 0) {
        isGameOver = true;
        sfx.gameOver();
        showEndScreen('MISSIONE FALLITA', 'La tua resistenza biologica è stata annientata nel borgo.');
      }
    }
  }

  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.radius += (sw.maxRadius - sw.radius) * 0.28;
    sw.life--;
    if (sw.life <= 0) shockwaves.splice(i, 1);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.08;
    p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function drawBorgoBackground(viewW, groundY) {
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#141c33');
  sky.addColorStop(0.55, '#3b2d4a');
  sky.addColorStop(1, '#c97a4b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewW, groundY);

  ctx.fillStyle = '#25263d';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let x = -120; x <= viewW + 180; x += 140) {
    const wx = x + cameraX * 0.15;
    const peak = 115 + Math.sin(wx * 0.004) * 34 + Math.cos(wx * 0.011) * 16;
    ctx.lineTo(x, peak);
  }
  ctx.lineTo(viewW, groundY);
  ctx.closePath();
  ctx.fill();

  const farOffset = -(cameraX * 0.35) % 420;
  for (let x = farOffset - 420; x < viewW + 420; x += 420) {
    ctx.fillStyle = '#33293a';
    ctx.fillRect(x + 30, groundY - 115, 78, 115);
    ctx.fillRect(x + 125, groundY - 92, 96, 92);
    ctx.fillRect(x + 245, groundY - 130, 68, 130);

    ctx.fillRect(x + 335, groundY - 168, 26, 168);
    ctx.beginPath();
    ctx.moveTo(x + 332, groundY - 168);
    ctx.lineTo(x + 348, groundY - 196);
    ctx.lineTo(x + 364, groundY - 168);
    ctx.closePath();
    ctx.fill();
  }

  ctx.save();
  ctx.translate(-cameraX, 0);

  const buildingColors = ['#7c5846', '#8d664f', '#6b4d3e', '#967157'];
  for (let bx = 0; bx < LEVEL_LENGTH; bx += 190) {
    if (bx + 220 < cameraX || bx > cameraX + viewW + 120) continue;
    const idx = Math.floor(bx / 190);
    const bh = 135 + ((idx * 37) % 55);
    const by = groundY - bh;

    ctx.fillStyle = buildingColors[idx % buildingColors.length];
    ctx.fillRect(bx, by, 182, bh);

    ctx.fillStyle = '#9a3412';
    ctx.fillRect(bx - 4, by - 8, 190, 10);

    ctx.fillStyle = '#291d18';
    ctx.beginPath();
    ctx.arc(bx + 42, groundY - 34, 18, Math.PI, 0);
    ctx.lineTo(bx + 60, groundY);
    ctx.lineTo(bx + 24, groundY);
    ctx.closePath();
    ctx.fill();

    for (let wy = by + 22; wy < groundY - 58; wy += 42) {
      [bx + 90, bx + 134].forEach(wx => {
        ctx.fillStyle = (idx + wy) % 3 === 0 ? '#fde68a' : '#1e293b';
        ctx.fillRect(wx, wy, 20, 26);
        ctx.fillStyle = '#334155';
        ctx.fillRect(wx - 3, wy + 26, 26, 4);
      });
    }

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(bx + 170, groundY - 68, 3, 68);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(bx + 167, groundY - 73, 9, 6);
  }

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(140, groundY - 82, 134, 30);
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 2;
  ctx.strokeRect(140, groundY - 82, 134, 30);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 9px monospace';
  ctx.fillText('BORGO DI AVELLINO', 150, groundY - 69);
  ctx.font = '8px monospace';
  ctx.fillText('ZTL • IRPINIA', 173, groundY - 58);

  ctx.fillStyle = '#16a34a';
  ctx.fillRect(LEVEL_LENGTH - 150, groundY - 96, 8, 96);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(LEVEL_LENGTH - 142, groundY - 92, 64, 24);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 9px monospace';
  ctx.fillText('FINE BORGO', LEVEL_LENGTH - 137, groundY - 77);

  ctx.restore();

  ctx.fillStyle = '#3f3f46';
  ctx.fillRect(0, groundY, viewW, BASE_H - groundY);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, groundY, viewW, 3);

  const stoneOffset = -(cameraX % 36);
  ctx.fillStyle = '#52525b';
  for (let x = stoneOffset; x < viewW; x += 36) {
    ctx.fillRect(x, groundY + 8, 30, 8);
    ctx.fillRect(x + 12, groundY + 22, 28, 8);
  }
}

function drawMetalSlugSoldier(x, y, w, h, facing, animTime, isPlayer, hitFlash, muzzleTimer, type = 'rifle') {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(facing, 1);

  const stride = Math.sin(animTime) * 6;
  const bodyColor = hitFlash > 0 ? '#ffffff' : isPlayer ? '#3b82f6' : type === 'boss' ? '#7f1d1d' : '#991b1b';
  const pantsColor = hitFlash > 0 ? '#ffffff' : isPlayer ? '#1d4ed8' : '#450a0a';
  const skinColor = hitFlash > 0 ? '#ffffff' : '#fdba74';

  ctx.fillStyle = pantsColor;
  ctx.fillRect(-9 + stride * 0.5, 4, 7, 16);
  ctx.fillRect(2 - stride * 0.5, 4, 7, 16);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-10 + stride * 0.5, 16, 9, 4);
  ctx.fillRect(2 - stride * 0.5, 16, 9, 4);

  ctx.fillStyle = bodyColor;
  ctx.fillRect(-10, -8, 20, 14);

  ctx.fillStyle = skinColor;
  ctx.fillRect(-8, -20, 16, 13);
  ctx.fillStyle = isPlayer ? '#ef4444' : '#334155';
  ctx.fillRect(-10, -22, 21, 5);
  if (isPlayer) {
    ctx.fillRect(-15, -20, 6, 3);
  }

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(2, -15, 4, 3);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(2, -3, type === 'boss' ? 22 : 17, 5);
  if (muzzleTimer > 0) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(19, -5);
    ctx.lineTo(30, -1);
    ctx.lineTo(19, 4);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function render() {
  resize();
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.width / dpr;
  const h = canvas.height / dpr;
  const scale = h / BASE_H;
  const viewW = w / scale;
  const groundY = BASE_H - 46;

  ctx.save();
  ctx.scale(dpr * scale, dpr * scale);

  const shakeX = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
  const shakeY = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
  ctx.translate(shakeX, shakeY);

  drawBorgoBackground(viewW, groundY);

  ctx.save();
  ctx.translate(-cameraX, 0);

  pickups.forEach(p => {
    if (p.collected) return;
    const py = groundY - 24 + Math.sin(worldTime * 0.08) * 3;
    ctx.fillStyle = p.type === 'bazooka' ? '#ea580c' : '#16a34a';
    ctx.fillRect(p.x, py, 20, 16);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 8px monospace';
    ctx.fillText(p.type === 'bazooka' ? 'BAZ' : '+1', p.x + 2, py + 11);
  });

  crates.forEach(c => {
    if (c.hp <= 0) return;
    const cy = groundY - 34;
    ctx.fillStyle = c.hitFlash > 0 ? '#ffffff' : '#92400e';
    ctx.fillRect(c.x, cy, 34, 34);
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.strokeRect(c.x, cy, 34, 34);
  });

  enemies.forEach(en => {
    if (en.hp <= 0) return;
    drawMetalSlugSoldier(
      en.x,
      en.y,
      en.w,
      en.h,
      en.dir,
      en.anim,
      false,
      en.hitFlash,
      en.shootTimer > 78 ? 1 : 0,
      en.type
    );
    if (en.hp < en.maxHp) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(en.x, en.y - 8, en.w, 4);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(en.x, en.y - 8, en.w * (en.hp / en.maxHp), 4);
    }
  });

  if (player.invulnTimer <= 0 || Math.floor(player.invulnTimer / 4) % 2 === 0) {
    drawMetalSlugSoldier(
      player.x,
      player.y,
      player.w,
      player.h,
      player.facing,
      player.animTime,
      true,
      0,
      player.muzzleTimer,
      'rifle'
    );
  }

  rockets.forEach(r => {
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
    ctx.scale(r.dir, 1);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-8, -3, 14, 6);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(6, -3);
    ctx.lineTo(12, 0);
    ctx.lineTo(6, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  bullets.forEach(b => {
    ctx.fillStyle = '#fde047';
    ctx.fillRect(b.x, b.y, b.w, b.h);
  });

  enemyBullets.forEach(eb => {
    ctx.fillStyle = eb.color || '#f87171';
    ctx.fillRect(eb.x, eb.y, eb.w, eb.h);
  });

  shockwaves.forEach(sw => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });

  particles.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  });
  ctx.globalAlpha = 1;

  ctx.restore();
  ctx.restore();
}

function loop() {
  update();
  render();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);