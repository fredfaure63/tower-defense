// ============================================================
// Tower Defense — Itération 2
// 5 vagues, 3 types d'ennemis, 2 types de tours :
//  - cannon : dégâts directs sur une cible
//  - zone   : zone d'effet qui inflige des dégâts dans le temps
// ============================================================

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const CELL = 40;                    // taille d'une case en pixels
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

// Conversion chemin (cases) -> points (pixels, centres des cases)
const waypoints = PATH.map(p => ({ x: p.x * CELL + CELL / 2, y: p.y * CELL + CELL / 2 }));

// --- Types d'ennemis ---
const ENEMY_TYPES = {
  normal: { hp: 40,  speed: 55,  reward: 20, radius: 10, color: '#c0392b' }, // rouge
  fast:   { hp: 30,  speed: 100, reward: 12, radius: 8,  color: '#e67e22' }, // orange, rapide (+20% PV, gain /2)
  tank:   { hp: 204, speed: 28,  reward: 30, radius: 13, color: '#7f8c8d' }, // gris, très robuste (+20% PV, gain /2)
};

// --- Types de tours ---
const TOWER_TYPES = {
  cannon: { name: 'Cannon', cost: 30, range: 110, damage: 12, fireRate: 0.6, color: '#4a6b8a', core: '#8ab4d6', max: 6 },
  zone:   { name: 'Zone',   cost: 60, radius: 75, dps: 9, color: '#8e44ad', core: '#c39bd3', max: 6 },
};

// --- Vagues : chaque vague = groupes d'ennemis à faire apparaître ---
const WAVES = [
  [{ type: 'normal', count: 8 }],
  [{ type: 'normal', count: 10 }, { type: 'fast', count: 4 }],
  [{ type: 'normal', count: 12 }, { type: 'fast', count: 8 }],
  [{ type: 'tank', count: 6 }, { type: 'normal', count: 10 }],
  [{ type: 'tank', count: 8 }, { type: 'fast', count: 10 }, { type: 'normal', count: 10 }],
];

const SPAWN_INTERVAL = 0.9;                    // secondes entre deux apparitions
const WAVE_DELAY = 4;                           // pause entre deux vagues
const waveBonus = (wave) => 15 + 5 * wave;      // or gagné en terminant une vague

// --- État du jeu ---
const state = {
  gold: 100,
  lives: 20,
  wave: 1,
  towers: [],
  enemies: [],
  projectiles: [],
  spawnQueue: [],
  spawnTimer: 0,
  betweenWaves: 2,          // délai avant la première vague
  selectedTower: 'cannon',
  gameOver: false,
  victory: false,
};

function startWave(n) {
  state.spawnQueue = [];
  for (const group of WAVES[n - 1]) {
    for (let i = 0; i < group.count; i++) state.spawnQueue.push(group.type);
  }
  state.spawnTimer = 0;
  if (n > 1) state.gold += waveBonus(n - 1); // bonus de fin de vague précédente
}

function spawnEnemy(type) {
  const t = ENEMY_TYPES[type];
  state.enemies.push({
    x: waypoints[0].x,
    y: waypoints[0].y,
    wpIndex: 1,
    type,
    hp: t.hp,
    maxHp: t.hp,
    speed: t.speed,
    reward: t.reward,
    radius: t.radius,
    color: t.color,
  });
}

function removeEnemy(e) {
  const idx = state.enemies.indexOf(e);
  if (idx !== -1) state.enemies.splice(idx, 1);
  state.gold += e.reward;
}

function placeTower(col, row) {
  const type = TOWER_TYPES[state.selectedTower];
  const key = col + ',' + row;
  if (pathCells.has(key)) return;
  if (state.towers.some(t => t.col === col && t.row === row)) return;
  if (state.gold < type.cost) return;
  // Limite : maximum `type.max` tours de ce type par partie
  const placed = state.towers.filter(t => t.type === state.selectedTower).length;
  if (placed >= type.max) return;
  state.gold -= type.cost;
  state.towers.push({
    col, row,
    type: state.selectedTower,
    x: col * CELL + CELL / 2,
    y: row * CELL + CELL / 2,
    cooldown: 0,
  });
}

// --- Sélection du type de tour : boutons ou touches 1 / 2 ---
function selectTower(name) {
  state.selectedTower = name;
  document.querySelectorAll('.tower-btn').forEach(b =>
    b.classList.toggle('selected', b.dataset.tower === name));
}
document.getElementById('btn-cannon').addEventListener('click', () => selectTower('cannon'));
document.getElementById('btn-zone').addEventListener('click', () => selectTower('zone'));
document.addEventListener('keydown', (e) => {
  if (e.key === '1') selectTower('cannon');
  if (e.key === '2') selectTower('zone');
});

// --- Clic sur le canvas : poser la tour sélectionnée ---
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

  // Gestion des vagues : quand tout est terminé, lancer la suivante (ou victoire)
  if (state.spawnQueue.length === 0 && state.enemies.length === 0) {
    if (state.wave > WAVES.length) {
      state.victory = true;
      return;
    }
    state.betweenWaves -= dt;
    if (state.betweenWaves <= 0) {
      startWave(state.wave);
      state.wave++;
      state.betweenWaves = WAVE_DELAY;
    }
  }

  // Apparition des ennemis
  if (state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy(state.spawnQueue.shift());
      state.spawnTimer = SPAWN_INTERVAL;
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
        if (state.lives <= 0) {
          state.lives = 0;
          state.gameOver = true;
          return;
        }
        continue;
      }
    } else {
      e.x += (dx / dist) * step;
      e.y += (dy / dist) * step;
    }
  }

  // Tours "zone" : dégâts dans le temps sur tous les ennemis dans le rayon
  for (const t of state.towers) {
    if (t.type !== 'zone') continue;
    const type = TOWER_TYPES[t.type];
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (Math.hypot(e.x - t.x, e.y - t.y) <= type.radius) {
        e.hp -= type.dps * dt;
        if (e.hp <= 0) removeEnemy(e);
      }
    }
  }

  // Tours "cannon" : tir sur l'ennemi le plus avancé à portée
  for (const t of state.towers) {
    if (t.type !== 'cannon') continue;
    const type = TOWER_TYPES[t.type];
    t.cooldown -= dt;
    if (t.cooldown > 0) continue;
    let best = null;
    let bestProgress = -1;
    for (const e of state.enemies) {
      if (Math.hypot(e.x - t.x, e.y - t.y) <= type.range && e.wpIndex > bestProgress) {
        best = e;
        bestProgress = e.wpIndex;
      }
    }
    if (best) {
      state.projectiles.push({ x: t.x, y: t.y, target: best, damage: type.damage, speed: 300 });
      t.cooldown = 1 / type.fireRate;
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
      if (p.target.hp <= 0) removeEnemy(p.target);
    } else {
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
    }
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

  // Zones d'effet (drawn sous les tours)
  for (const t of state.towers) {
    if (t.type !== 'zone') continue;
    const type = TOWER_TYPES[t.type];
    ctx.fillStyle = 'rgba(142, 68, 173, 0.25)';
    ctx.beginPath();
    ctx.arc(t.x, t.y, type.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(142, 68, 173, 0.7)';
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Tours
  for (const t of state.towers) {
    const type = TOWER_TYPES[t.type];
    ctx.fillStyle = type.color;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = type.core;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ennemis
  for (const e of state.enemies) {
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.fill();
    // Barre de vie
    ctx.fillStyle = '#222';
    ctx.fillRect(e.x - 12, e.y - e.radius - 8, 24, 4);
    ctx.fillStyle = '#2ecc71';
    ctx.fillRect(e.x - 12, e.y - e.radius - 8, 24 * Math.max(0, e.hp / e.maxHp), 4);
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
    ctx.font = '20px Arial';
    ctx.fillStyle = '#eee';
    ctx.fillText('Recharge la page pour rejouer', canvas.width / 2, canvas.height / 2 + 40);
  }
}

// --- HUD ---
function drawHud() {
  document.getElementById('gold').textContent = state.gold;
  document.getElementById('lives').textContent = state.lives;
  document.getElementById('wave').textContent = Math.min(state.wave, WAVES.length) + '/' + WAVES.length;
  const msg = document.getElementById('message');
  if (state.gameOver) msg.textContent = '💀 Perdu !';
  else if (state.victory) msg.textContent = '🏆 Toutes les vagues sont vaincues !';
  else if (state.spawnQueue.length === 0 && state.enemies.length === 0)
    msg.textContent = `Vague ${state.wave} dans ${Math.ceil(state.betweenWaves)}s…`;
  else
    msg.textContent = `Ennemis restants : ${state.spawnQueue.length + state.enemies.length}`;

  // Compteurs de tours posées (max par type) + état des boutons
  for (const name of Object.keys(TOWER_TYPES)) {
    const type = TOWER_TYPES[name];
    const placed = state.towers.filter(t => t.type === name).length;
    document.getElementById('count-' + name).textContent = `${placed}/${type.max}`;
    const btn = document.getElementById('btn-' + name);
    btn.classList.toggle('maxed', placed >= type.max);
    btn.classList.toggle('poor', state.gold < type.cost);
  }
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

requestAnimationFrame(loop);
