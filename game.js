// ============================================================
// Tower Defense — Itération 3
//  - 2 niveaux : cartes (chemins) différentes
//  - Niveau 2 : chaque tour peut être améliorée UNE fois (40 or)
// ============================================================

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const CELL = 40;                    // taille d'une case en pixels
const COLS = canvas.width / CELL;   // 20
const ROWS = canvas.height / CELL;  // 15

// --- Niveaux : chaque niveau a son propre chemin ---
const LEVELS = [
  {
    name: 'Niveau 1',
    path: [
      { x: -1, y: 2 }, { x: 17, y: 2 }, { x: 17, y: 7 },
      { x: 2, y: 7 }, { x: 2, y: 12 }, { x: 19, y: 12 },
    ],
    waves: [
      [{ type: 'normal', count: 8 }],
      [{ type: 'normal', count: 10 }, { type: 'fast', count: 4 }],
      [{ type: 'normal', count: 12 }, { type: 'fast', count: 8 }],
      [{ type: 'tank', count: 6 }, { type: 'normal', count: 10 }],
      [{ type: 'tank', count: 8 }, { type: 'fast', count: 10 }, { type: 'normal', count: 10 }],
    ],
  },
  {
    name: 'Niveau 2',
    path: [
      { x: -1, y: 12 }, { x: 18, y: 12 }, { x: 18, y: 4 }, { x: 8, y: 4 },
      { x: 8, y: 9 }, { x: 3, y: 9 }, { x: 3, y: 1 }, { x: 19, y: 1 },
    ],
    // 7 vagues au niveau 2 : les 5 classiques + 2 vagues finales plus corsées
    waves: [
      [{ type: 'normal', count: 8 }],
      [{ type: 'normal', count: 10 }, { type: 'fast', count: 4 }],
      [{ type: 'normal', count: 12 }, { type: 'fast', count: 8 }],
      [{ type: 'tank', count: 6 }, { type: 'normal', count: 10 }],
      [{ type: 'tank', count: 8 }, { type: 'fast', count: 10 }, { type: 'normal', count: 10 }],
      [{ type: 'tank', count: 10 }, { type: 'fast', count: 10 }, { type: 'normal', count: 10 }],
      [{ type: 'tank', count: 12 }, { type: 'fast', count: 12 }, { type: 'normal', count: 15 }],
    ],
  },
];

// Vagues du niveau en cours (niveau 1 par défaut avant le choix du niveau)
function currentWaves() {
  const lvl = LEVELS[state.level - 1] || LEVELS[0];
  return lvl.waves;
}

let pathCells = new Set();
let waypoints = [];

// Recalcule les cases du chemin et les points en pixels pour un niveau
function computePath(path) {
  pathCells = new Set();
  for (let i = 0; i < path.length - 1; i++) {
    let { x, y } = path[i];
    const target = path[i + 1];
    while (x !== target.x || y !== target.y) {
      pathCells.add(x + ',' + y);
      x += Math.sign(target.x - x);
      y += Math.sign(target.y - y);
    }
    pathCells.add(target.x + ',' + target.y);
  }
  waypoints = path.map(p => ({ x: p.x * CELL + CELL / 2, y: p.y * CELL + CELL / 2 }));
}

// --- Types d'ennemis ---
const ENEMY_TYPES = {
  normal: { hp: 40,  speed: 55,  reward: 20, radius: 10, color: '#c0392b' }, // rouge
  fast:   { hp: 30,  speed: 100, reward: 12, radius: 8,  color: '#e67e22' }, // orange, rapide
  tank:   { hp: 204, speed: 28,  reward: 30, radius: 13, color: '#7f8c8d' }, // gris, très robuste
};

// --- Types de tours ---
const TOWER_TYPES = {
  cannon: { name: 'Cannon', cost: 30, range: 110, damage: 12, fireRate: 0.6, color: '#4a6b8a', core: '#8ab4d6', max: 6 },
  zone:   { name: 'Zone',   cost: 60, radius: 75, dps: 9, color: '#8e44ad', core: '#c39bd3', max: 6 },
};

const UPGRADE_COST = 40; // coût d'une amélioration (niveau 2 uniquement)

const SPAWN_INTERVAL = 0.9;
const WAVE_DELAY = 4;
const waveBonus = (wave) => 15 + 5 * wave;

// --- État du jeu ---
const state = {
  started: false,   // vrai quand un niveau est choisi
  level: 0,
  gold: 100,
  lives: 20,
  wave: 1,
  towers: [],
  enemies: [],
  projectiles: [],
  spawnQueue: [],
  spawnTimer: 0,
  betweenWaves: 2,
  waveActive: false,     // vrai quand une vague est en cours
  selectedTower: 'cannon',
  gameOver: false,
  victory: false,
};

function loadLevel(n) {
  computePath(LEVELS[n - 1].path);
  state.started = true;
  state.level = n;
  state.gold = 100;
  state.lives = 20;
  state.wave = 1;
  state.towers = [];
  state.enemies = [];
  state.projectiles = [];
  state.spawnQueue = [];
  state.spawnTimer = 0;
  state.betweenWaves = 2;
  state.waveActive = false;
  state.gameOver = false;
  state.victory = false;
  document.getElementById('level').textContent = LEVELS[n - 1].name;
  document.getElementById('menu').style.display = 'none';
}

// --- Menu de sélection du niveau ---
document.getElementById('btn-level1').addEventListener('click', () => loadLevel(1));
document.getElementById('btn-level2').addEventListener('click', () => loadLevel(2));
computePath(LEVELS[0].path); // affiche le chemin du niveau 1 derrière le menu

function startWave(n) {
  state.spawnQueue = [];
  for (const group of currentWaves()[n - 1]) {
    for (let i = 0; i < group.count; i++) state.spawnQueue.push(group.type);
  }
  state.spawnTimer = 0;
  state.waveActive = true;
}

function spawnEnemy(type) {
  const t = ENEMY_TYPES[type];
  state.enemies.push({
    x: waypoints[0].x, y: waypoints[0].y, wpIndex: 1,
    type, hp: t.hp, maxHp: t.hp, speed: t.speed,
    reward: t.reward, radius: t.radius, color: t.color,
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
  const tower = {
    col, row,
    type: state.selectedTower,
    x: col * CELL + CELL / 2,
    y: row * CELL + CELL / 2,
    cooldown: 0,
    level: 1,
  };
  // Les stats effectives sont copiées sur la tour (elles pourront être améliorées)
  if (tower.type === 'cannon') {
    tower.range = type.range;
    tower.damage = type.damage;
    tower.fireRate = type.fireRate;
  } else {
    tower.radius = type.radius;
    tower.dps = type.dps;
  }
  state.towers.push(tower);
}

// --- Amélioration d'une tour (niveau 2 uniquement, UNE seule fois) ---
function tryUpgrade(tower) {
  if (state.level !== 2) return;      // améliorations réservées au niveau 2
  if (tower.level >= 2) return;       // déjà améliorée
  if (state.gold < UPGRADE_COST) return;
  state.gold -= UPGRADE_COST;
  tower.level = 2;
  if (tower.type === 'cannon') {
    tower.damage = Math.round(tower.damage * 1.5); // 12 -> 18
    tower.range = Math.round(tower.range * 1.2);   // 110 -> 132
  } else {
    tower.dps = Math.round(tower.dps * 1.5);       // 9 -> 14
    tower.radius = Math.round(tower.radius * 1.2); // 75 -> 90
  }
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

// --- Clic sur le canvas : améliorer une tour existante, ou en poser une nouvelle ---
canvas.addEventListener('click', (event) => {
  if (!state.started || state.gameOver || state.victory) return;
  const rect = canvas.getBoundingClientRect();
  const col = Math.floor((event.clientX - rect.left) / CELL);
  const row = Math.floor((event.clientY - rect.top) / CELL);
  const existing = state.towers.find(t => t.col === col && t.row === row);
  if (existing) {
    tryUpgrade(existing);
    return;
  }
  placeTower(col, row);
});

// --- Mise à jour ---
function update(dt) {
  if (!state.started || state.gameOver || state.victory) return;

  // Gestion des vagues
  if (state.spawnQueue.length === 0 && state.enemies.length === 0) {
    if (state.waveActive) {
      // La vague en cours est terminée
      state.waveActive = false;
      state.gold += waveBonus(state.wave);
      if (state.wave >= currentWaves().length) {
        state.victory = true;
        return;
      }
      state.wave++;
      state.betweenWaves = WAVE_DELAY;
    } else {
      // Pause entre deux vagues (ou avant la première)
      state.betweenWaves -= dt;
      if (state.betweenWaves <= 0) {
        startWave(state.wave);
        state.betweenWaves = WAVE_DELAY;
      }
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
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (Math.hypot(e.x - t.x, e.y - t.y) <= t.radius) {
        e.hp -= t.dps * dt;
        if (e.hp <= 0) removeEnemy(e);
      }
    }
  }

  // Tours "cannon" : tir sur l'ennemi le plus avancé à portée
  for (const t of state.towers) {
    if (t.type !== 'cannon') continue;
    t.cooldown -= dt;
    if (t.cooldown > 0) continue;
    let best = null;
    let bestProgress = -1;
    for (const e of state.enemies) {
      if (Math.hypot(e.x - t.x, e.y - t.y) <= t.range && e.wpIndex > bestProgress) {
        best = e;
        bestProgress = e.wpIndex;
      }
    }
    if (best) {
      state.projectiles.push({ x: t.x, y: t.y, target: best, damage: t.damage, speed: 300 });
      t.cooldown = 1 / t.fireRate;
    }
  }

  // Déplacement des projectiles et dégâts
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    if (!state.enemies.includes(p.target)) {
      state.projectiles.splice(i, 1);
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

  // Zones d'effet
  for (const t of state.towers) {
    if (t.type !== 'zone') continue;
    ctx.fillStyle = 'rgba(142, 68, 173, 0.25)';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(142, 68, 173, 0.7)';
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Tours (anneau doré = améliorée niveau 2)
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
    if (t.level >= 2) {
      ctx.strokeStyle = '#ffd24a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 17, 0, Math.PI * 2);
      ctx.stroke();
    }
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
  document.getElementById('wave').textContent = Math.min(state.wave, currentWaves().length) + '/' + currentWaves().length;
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
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;
  update(dt);
  draw();
  drawHud();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
