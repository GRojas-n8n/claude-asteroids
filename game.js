'use strict';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = 800;
const H = 600;

// ── Input ─────────────────────────────────────────────────────────────────────
const keys = {};
const justPressed = {};

window.addEventListener('keydown', e => {
  justPressed[e.code] = !keys[e.code];
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function pressed(code) {
  const val = justPressed[code];
  justPressed[code] = false;
  return val;
}

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap  = (v, max) => ((v % max) + max) % max;
const dist  = (a, b)   => Math.hypot(a.x - b.x, a.y - b.y);
const rand  = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));

// ── Bullet ────────────────────────────────────────────────────────────────────
class Bullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    const SPEED = 520;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
    this.ttl  = 1.1;
    this.radius = 2;
    this.dead = false;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Asteroid ──────────────────────────────────────────────────────────────────
const RADII  = [0, 16, 30, 50];   // por tamaño 1, 2, 3
const SPEEDS = [0, 85, 55, 32];   // velocidad base por tamaño
const POINTS = [0, 100, 50, 20];  // puntos por tamaño

class Asteroid {
  constructor(x, y, size = 3) {
    this.x    = x;
    this.y    = y;
    this.size = size;
    this.radius = RADII[size];
    this.dead = false;

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    const n = randInt(8, 13);
    this.verts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt) {
    this.x   = wrap(this.x + this.vx * dt, W);
    this.y   = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split() {
    if (this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, this.size - 1),
      new Asteroid(this.x, this.y, this.size - 1),
    ];
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';
    ctx.beginPath();
    ctx.moveTo(this.verts[0][0], this.verts[0][1]);
    for (let i = 1; i < this.verts.length; i++)
      ctx.lineTo(this.verts[i][0], this.verts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

// ── Ship ──────────────────────────────────────────────────────────────────────
class Ship {
  constructor() { this.reset(); }

  reset() {
    this.x      = W / 2;
    this.y      = H / 2;
    this.angle  = -Math.PI / 2;
    this.vx     = 0;
    this.vy     = 0;
    this.radius = 12;
    this.thrusting     = false;
    this.invincible    = 3;
    this.shootCooldown = 0;
    this.tripleShot    = 0;
    this.shield        = 0;
    this.hyperThrust   = 0;
    this.dead          = false;
  }

  update(dt) {
    if (this.dead) return;
    if (this.invincible    > 0) this.invincible    -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.tripleShot    > 0) this.tripleShot    -= dt;
    if (this.shield        > 0) this.shield        -= dt;
    if (this.hyperThrust   > 0) this.hyperThrust   -= dt;

    const ROT    = 3.5; // rad/s
    const THRUST = this.hyperThrust > 0 ? 260 * HYPER_THRUST_MULT : 260;
    const DRAG   = this.hyperThrust > 0 ? HYPER_DRAG : 0.987;

    if (keys['ArrowLeft'])  this.angle -= ROT * dt;
    if (keys['ArrowRight']) this.angle += ROT * dt;

    this.thrusting = !!keys['ArrowUp'];
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot() {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;
    if (this.tripleShot > 0) {
      const SPREAD = 0.26; // ~15° entre cada bala
      return [-SPREAD, 0, SPREAD].map(offset => {
        const a = this.angle + offset;
        return new Bullet(this.x + Math.cos(a) * NOSE, this.y + Math.sin(a) * NOSE, a);
      });
    }
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    return [new Bullet(ox, oy, this.angle)];
  }

  draw() {
    if (this.dead) return;
    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';

    // Silueta clásica: triángulo con muesca trasera
    ctx.beginPath();
    ctx.moveTo( 20,  0);   // nariz
    ctx.lineTo(-12, -9);   // ala izquierda
    ctx.lineTo( -7,  0);   // muesca trasera
    ctx.lineTo(-12,  9);   // ala derecha
    ctx.closePath();
    ctx.stroke();

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35) {
      const boosted = this.hyperThrust > 0;
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - rand(6, boosted ? 26 : 14), 0);
      ctx.lineTo(-8,  4);
      ctx.strokeStyle = boosted ? 'rgba(255, 0, 255, 0.85)' : 'rgba(255, 130, 0, 0.85)';
      ctx.stroke();
    }

    ctx.restore();

    if (this.shield > 0) {
      const flicker = this.shield < 1 && Math.floor(this.shield * 10) % 2 === 0;
      if (!flicker) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.strokeStyle = 'rgba(0,255,0,0.7)';
        ctx.lineWidth   = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (this.hyperThrust > 0) {
      const flicker = this.hyperThrust < 1 && Math.floor(this.hyperThrust * 10) % 2 === 0;
      if (!flicker) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.strokeStyle = 'rgba(255,0,255,0.6)';
        ctx.lineWidth   = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
class Particle {
  constructor(x, y) {
    this.x  = x;
    this.y  = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx   = Math.cos(angle) * speed;
    this.vy   = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl  = this.life;
    this.dead = false;
  }

  update(dt) {
    this.x  += this.vx * dt;
    this.y  += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    const alpha = this.ttl / this.life;
    ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

// ── Power-ups ──────────────────────────────────────────────────────────────────
const POWERUP_TTL           = 8;    // segundos que el power-up permanece en pantalla
const TRIPLE_SHOT_DURATION  = 10;   // segundos que dura el efecto de disparo triple
const SHIELD_DURATION       = 5;    // segundos que dura el efecto de escudo
const SLOW_MOTION_DURATION  = 6;    // segundos que dura el efecto de movimiento lento
const SLOW_MOTION_FACTOR    = 0.5;  // velocidad de los asteroides durante el efecto
const HYPER_THRUST_DURATION = 8;    // segundos que dura el efecto de hiperpropulsión
const HYPER_THRUST_MULT     = 2.2;  // multiplicador de aceleración durante el efecto
const HYPER_DRAG            = 0.995; // fricción menor → mayor velocidad máxima
const POWERUP_TYPES = ['triple', 'shield', 'slow', 'nova', 'hyper']; // tipos posibles, uno por nivel

class PowerUp {
  constructor(x, y, type) {
    this.x = x;
    this.y = y;
    this.type = type; // 'triple' | 'shield' | 'slow' | 'nova' | 'hyper'
    this.radius = 10;
    this.ttl = POWERUP_TTL;
    this.pulse = 0;
    this.dead = false;
  }

  update(dt) {
    this.pulse += dt;
    this.ttl   -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    const scale = 1 + Math.sin(this.pulse * 4) * 0.12;
    ctx.scale(scale, scale);
    const COLORS = { triple: '#0ff', shield: '#0f0', slow: '#ff0', nova: '#f80', hyper: '#f0f' };
    ctx.strokeStyle = COLORS[this.type];
    ctx.lineWidth   = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    if (this.type === 'shield') {
      ctx.moveTo(0, -6);
      ctx.lineTo(5, -3);
      ctx.lineTo(5,  3);
      ctx.lineTo(0,  6);
      ctx.lineTo(-5, 3);
      ctx.lineTo(-5, -3);
      ctx.closePath();
    } else if (this.type === 'slow') {
      // Glifo de reloj de arena
      ctx.moveTo(-5, -6);
      ctx.lineTo(5, -6);
      ctx.lineTo(-5, 6);
      ctx.lineTo(5, 6);
      ctx.closePath();
    } else if (this.type === 'nova') {
      // Glifo de estallido (rayos radiales)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * 2, Math.sin(a) * 2);
        ctx.lineTo(Math.cos(a) * 6, Math.sin(a) * 6);
      }
    } else if (this.type === 'hyper') {
      // Glifo de doble flecha (avance rápido)
      ctx.moveTo(-6, -6); ctx.lineTo(0, 0); ctx.lineTo(-6, 6);
      ctx.moveTo(-1, -6); ctx.lineTo(5, 0); ctx.lineTo(-1, 6);
    } else {
      ctx.moveTo(0, 0); ctx.lineTo(0, -6);
      ctx.moveTo(0, 0); ctx.lineTo(-5, 4);
      ctx.moveTo(0, 0); ctx.lineTo(5, 4);
    }
    ctx.stroke();
    ctx.restore();
  }
}

// ── Estado del juego ──────────────────────────────────────────────────────────
let ship, bullets, asteroids, particles;
let score, lives, level;
let state;      // 'playing' | 'dead' | 'gameover'
let deadTimer;
let powerUp;                  // power-up activo en pantalla (o null)
let powerUpSpawnedThisLevel;  // ya apareció uno en el nivel actual
let killsThisLevel;           // asteroides destruidos en el nivel actual
let powerUpKillThreshold;     // nº de destrucciones tras el cual aparece el power-up
let powerUpType;              // tipo del power-up del nivel actual (ver POWERUP_TYPES)
let slowMotion;               // segundos restantes del efecto de movimiento lento (0 = inactivo)

function spawnAsteroids(count) {
  const SAFE_DIST = 130;
  for (let i = 0; i < count; i++) {
    let x, y;
    do {
      x = rand(0, W);
      y = rand(0, H);
    } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
    asteroids.push(new Asteroid(x, y, 3));
  }
}

function initGame() {
  ship          = new Ship();
  bullets   = [];
  asteroids = [];
  particles = [];
  score  = 0;
  lives  = 3;
  level  = 1;
  state  = 'playing';
  powerUp                = null;
  powerUpSpawnedThisLevel = false;
  killsThisLevel          = 0;
  powerUpKillThreshold    = randInt(1, 4);
  powerUpType             = POWERUP_TYPES[randInt(0, POWERUP_TYPES.length - 1)];
  slowMotion              = 0;
  spawnAsteroids(4);
}

function nextLevel() {
  level++;
  bullets   = [];
  particles = [];
  powerUpSpawnedThisLevel = false;
  killsThisLevel          = 0;
  powerUpKillThreshold    = randInt(1, 3 + level);
  powerUpType             = POWERUP_TYPES[randInt(0, POWERUP_TYPES.length - 1)];
  slowMotion              = 0;
  ship.reset();
  spawnAsteroids(3 + level);
}

function explode(x, y, count = 8) {
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
}

function killShip() {
  explode(ship.x, ship.y, 14);
  ship.dead = true;
  lives--;
  if (lives <= 0) {
    state = 'gameover';
  } else {
    state     = 'dead';
    deadTimer = 2;
  }
}

// ── Update ────────────────────────────────────────────────────────────────────
function update(dt) {
  if (state === 'gameover') {
    if (pressed('Space')) initGame();
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    return;
  }

  if (state === 'dead') {
    deadTimer -= dt;
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    asteroids.forEach(a => a.update(dt));
    if (deadTimer <= 0) { state = 'playing'; ship.reset(); }
    return;
  }

  // Disparar
  if (pressed('Space')) {
    bullets.push(...ship.tryShoot());
  }

  if (slowMotion > 0) slowMotion -= dt;
  const asteroidDt = slowMotion > 0 ? dt * SLOW_MOTION_FACTOR : dt;

  ship.update(dt);
  bullets.forEach(b => b.update(dt));
  asteroids.forEach(a => a.update(asteroidDt));
  particles.forEach(p => p.update(dt));
  if (powerUp) {
    powerUp.update(dt);
    if (powerUp.dead) powerUp = null;
  }

  bullets   = bullets.filter(b => !b.dead);
  particles = particles.filter(p => !p.dead);

  // Bala vs asteroide
  const newAsteroids = [];
  let powerUpSpawnPos = null;
  for (const b of bullets) {
    for (const a of asteroids) {
      if (!a.dead && !b.dead && dist(b, a) < a.radius) {
        b.dead = true;
        a.dead = true;
        score += POINTS[a.size];
        explode(a.x, a.y, a.size * 5);
        newAsteroids.push(...a.split());

        killsThisLevel++;
        if (!powerUpSpawnedThisLevel && killsThisLevel >= powerUpKillThreshold) {
          powerUpSpawnedThisLevel = true;
          powerUpSpawnPos = { x: a.x, y: a.y };
        }
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead).concat(newAsteroids);
  bullets   = bullets.filter(b => !b.dead);

  if (!powerUp && powerUpSpawnPos) {
    powerUp = new PowerUp(powerUpSpawnPos.x, powerUpSpawnPos.y, powerUpType);
  }

  // Nave vs power-up
  if (powerUp && dist(ship, powerUp) < ship.radius + powerUp.radius) {
    if (powerUp.type === 'triple') {
      ship.tripleShot = TRIPLE_SHOT_DURATION;
    } else if (powerUp.type === 'shield') {
      ship.shield = SHIELD_DURATION;
    } else if (powerUp.type === 'slow') {
      slowMotion = SLOW_MOTION_DURATION;
    } else if (powerUp.type === 'nova') {
      for (const a of asteroids) {
        score += POINTS[a.size];
        explode(a.x, a.y, a.size * 5);
      }
      asteroids = [];
    } else if (powerUp.type === 'hyper') {
      ship.hyperThrust = HYPER_THRUST_DURATION;
    }
    powerUp = null;
  }

  // Nave vs asteroide
  if (ship.invincible <= 0) {
    for (const a of asteroids) {
      if (dist(ship, a) < ship.radius + a.radius * 0.82) {
        if (ship.shield > 0) {
          ship.shield     = 0;
          ship.invincible = 1;
          a.dead = true;
          score += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
          asteroids = asteroids.filter(x => !x.dead).concat(a.split());
        } else {
          killShip();
        }
        break;
      }
    }
  }

  // Nivel completado
  if (asteroids.length === 0) nextLevel();
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function drawLifeIcon(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth   = 1.2;
  ctx.lineJoin    = 'round';
  ctx.beginPath();
  ctx.moveTo( 9,  0);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-3,  0);
  ctx.lineTo(-6,  5);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawHUD() {
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';

  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${score}`, 14, 26);

  ctx.textAlign = 'center';
  ctx.fillText(`NIVEL ${level}`, W / 2, 26);

  for (let i = 0; i < lives; i++)
    drawLifeIcon(W - 16 - i * 22, 18);

  let statusY = 50;
  ctx.textAlign = 'center';
  if (ship.tripleShot > 0) {
    ctx.fillStyle = '#0ff';
    ctx.fillText(`DISPARO TRIPLE ${ship.tripleShot.toFixed(1)}s`, W / 2, statusY);
    statusY += 22;
  }
  if (ship.shield > 0) {
    ctx.fillStyle = '#0f0';
    ctx.fillText(`ESCUDO ${ship.shield.toFixed(1)}s`, W / 2, statusY);
    statusY += 22;
  }
  if (slowMotion > 0) {
    ctx.fillStyle = '#ff0';
    ctx.fillText(`MOVIMIENTO LENTO ${slowMotion.toFixed(1)}s`, W / 2, statusY);
    statusY += 22;
  }
  if (ship.hyperThrust > 0) {
    ctx.fillStyle = '#f0f';
    ctx.fillText(`HIPERPROPULSIÓN ${ship.hyperThrust.toFixed(1)}s`, W / 2, statusY);
  }
}

function drawOverlay(title, sub) {
  ctx.textAlign   = 'center';
  ctx.fillStyle   = '#fff';
  ctx.font        = 'bold 46px monospace';
  ctx.fillText(title, W / 2, H / 2 - 18);
  ctx.font        = '18px monospace';
  ctx.fillStyle   = 'rgba(255,255,255,0.65)';
  ctx.fillText(sub, W / 2, H / 2 + 22);
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  particles.forEach(p => p.draw());
  asteroids.forEach(a => a.draw());
  if (powerUp) powerUp.draw();
  bullets.forEach(b => b.draw());
  ship.draw();

  drawHUD();

  if (state === 'gameover')
    drawOverlay('GAME OVER', `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`);
}

// ── Loop principal ────────────────────────────────────────────────────────────
let lastTime = null;

function loop(ts) {
  const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

initGame();
requestAnimationFrame(loop);
