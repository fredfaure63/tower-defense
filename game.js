// ============================================================
// Tower Defense — Itération 1
// Une vague d'ennemis, un type de tour, pose de tours au clic.
// ============================================================

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const CELL = 40;                 // taille d'une case en pixels
const COLS = canvas.width / CELL;   // 20
const ROWS = canvas.height / CELL;  // 15

// --- Chemin suivi par les ennemis (en coordonnées de cases) ---
const PATH = [
  { x: -1, y: 2 }, { x: 17, y: 2 }, { x: 17, y: 7 },
  { x: 2, y: 7 }, { x: 2, y: 12 }, { x: 19, y: 12 },
];

// Cases occupées par le chemin (pour interdire d'y poser une tour)
const pathCells = new Set();
for (let i = 0; i < PATH.length - 1; i++) {
  let { x, y } = PATH[i];
  const target = PATH[i + 1];
  while (x !== target.x || y !== target.y) {
    pathCells.add(x + ',' + y);
    x += Math.sign(target.x - x);
    y += Math.sign(target.y - y);
  }
  pathCells.add(target.x + ',' + target.y);
}

// --- État du jeu ---
const state = {
  gold: 100,
  lives: 20,
  wave: 1,
  towers: [],
  enemies: [],
  projectiles: [],
  spawnQueue: 0,
  spawnTimer: 0,
  gameOver: false,
  victory: false,
};

const TOWER = { cost: 30, range: 110, damage: 12, fireRate: 0.6 }; // tirs par seconde
const ENEMY = { hp: 40, speed: 55, reward: 20 }; // vitesse en px/s

// --- Conversion chemin (cases) -> points (pixels, centres des cases) ---
const waypoints = PATH.map(p => ({ x: p.x * CELL + CELL / 2, y: p.y * CELL + CELL / 2 }));

function spawnEnemy() {
  state.enemies.push({
    x: waypoints[0].x,
    y: waypoints[0].y,
    wpIndex: 1,
    hp: ENEMY.hp,
    maxHp: ENEMY.hp,
    speed: ENEMY.speed,
    reward: ENEMY.reward,
  });
}

function placeTower(col, row) {
  const key = col + ',' + row;
  if (pathCells.has(key)) return;
  if (state.towers.some(t => t.col === col && t.row === row)) return;
  if (state.gold < TOWER.cost) return;
  state.gold -= TOWER.cost;
  state.towers.push({
    col, row,
    x: col * CELL + CELL / 2,
    y: row * CELL + CELL / 2,
    cooldown: 0,
  });
}

// --- Gestion du clic : poser une tour ---
canvas.addEventListener('click', (event) => {
  if (state.gameOver || state.victory) return;
  const rect = canvas.getBoundingClientRect();
  const col = Math.floor((event.clientX - rect.left) / CELL);
  const row = Math.floor((event.clientY - rect.top) / CELL);
  placeTower(col, row);
});

// --- Mise à jour ---
function update(dt) {
  if (state.gameOver || state.victory) return;

  // Apparition des ennemis de la vague
  if (state.spawnQueue > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy();
      state.spawnQueue--;
      state.spawnTimer = 1; // 1 ennemi par seconde
    }
  }

  // Déplacement des ennemis le long du chemin
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    const target = waypoints[e.wpIndex];
    const dx = target.x - e.x;
    const dy = target.y - e.y;
    const dist = Math.hypot(dx, dy);
    const step = e.speed * dt;
    if (step >= dist) {
      e.x = target.x;
      e.y = target.y;
      e.wpIndex++;
      if (e.wpIndex >= waypoints.length) {
        // L'ennemi a traversé : on perd une vie
        state.enemies.splice(i, 1);
        state.lives--;
        if (state.lives <= 0) state.gameOver = true;
        continue;
      }
    } else {
      e.x += (dx / dist) * step;
      e.y += (dy / dist) * step;
    }
  }

  // Les tours tirent sur l'ennemi le plus avancé à portée
  for (const t of state.towers) {
    t.cooldown -= dt;
    if (t.cooldown > 0) continue;
    let best = null;
    let bestProgress = -1;
    for (const e of state.enemies) {
      const d = Math.hypot(e.x - t.x, e.y - t.y);
      if (d <= TOWER.range && e.wpIndex > bestProgress) {
        best = e;
        bestProgress = e.wpIndex;
      }
    }
    if (best) {
      state.projectiles.push({ x: t.x, y: t.y, target: best, damage: TOWER.damage, speed: 300 });
      t.cooldown = 1 / TOWER.fireRate;
    }
  }

  // Déplacement des projectiles et dégâts
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    if (!state.enemies.includes(p.target)) {
      state.projectiles.splice(i, 1); // cible déjà morte
      continue;
    }
    const dx = p.target.x - p.x;
    const dy = p.target.y - p.y;
    const dist = Math.hypot(dx, dy);
    const step = p.speed * dt;
    if (step >= dist) {
      p.target.hp -= p.damage;
      state.projectiles.splice(i, 1);
      if (p.target.hp <= 0) {
        const idx = state.enemies.indexOf(p.target);
        if (idx !== -1) state.enemies.splice(idx, 1);
        state.gold += p.target.reward;
      }
    } else {
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
    }
  }

  // Victoire : plus d'ennemis ni à spawner
  if (state.spawnQueue === 0 && state.enemies.length === 0) {
    state.victory = true;
  }
}

// --- Dessin ---
function draw() {
  // Herbe
  ctx.fillStyle = '#3f7a3f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Chemin
  ctx.strokeStyle = '#c2a06b';
  ctx.lineWidth = CELL - 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(waypoints[0].x, waypoints[0].y);
  for (const w of waypoints.slice(1)) ctx.lineTo(w.x, w.y);
  ctx.stroke();

  // Tours
  for (const t of state.towers) {
    ctx.fillStyle = '#4a6b8a';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8ab4d6';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ennemis
  for (const e of state.enemies) {
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.arc(e.x, e.y, 10, 0, Math.PI * 2);
    ctx.fill();
    // Barre de vie
    ctx.fillStyle = '#222';
    ctx.fillRect(e.x - 12, e.y - 18, 24, 4);
    ctx.fillStyle = '#2ecc71';
    ctx.fillRect(e.x - 12, e.y - 18, 24 * (e.hp / e.maxHp), 4);
  }

  // Projectiles
  ctx.fillStyle = '#f1c40f';
  for (const p of state.projectiles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Écrans de fin
  if (state.gameOver || state.victory) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = state.victory ? '#2ecc71' : '#e74c3c';
    ctx.font = 'bold 48px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(state.victory ? '🏆 VICTOIRE !' : '💀 GAME OVER', canvas.width / 2, canvas.height / 2);
  }
}

// --- HUD ---
function drawHud() {
  document.getElementById('gold').textContent = state.gold;
  document.getElementById('lives').textContent = state.lives;
  document.getElementById('wave').textContent = state.wave;
  document.getElementById('message').textContent =
    state.gameOver ? 'Recharge la page pour rejouer.' :
    state.victory ? 'Bien joué !' :
    `Ennemis restants : ${state.spawnQueue + state.enemies.length}`;
}

// --- Boucle principale ---
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.1); // delta temps en secondes (max 0.1s)
  lastTime = now;
  update(dt);
  draw();
  drawHud();
  requestAnimationFrame(loop);
}

// Lancement de la vague 1 : 10 ennemis
state.spawnQueue = 10;
requestAnimationFrame(loop);
