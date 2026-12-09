// ============================================================
// Tower Defense — Itération 5
//  - Top 10 des scores en localStorage (persiste), nom du joueur
//  - Niveau 3 : nouveau tracé, 20-40% du chemin bloqué aléatoirement
//  - Nouvelle tour "à soldats" (1 soldat/10s, 2 si améliorée)
//  - Nouveau monstre : le mort-vivant (ressuscite 1 fois)
// ============================================================

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const CELL = 40;                    // taille d'une case en pixels
const COLS = canvas.width / CELL;   // 20
const ROWS = canvas.height / CELL;  // 15

// Portée à laquelle un monstre peut attaquer une tour/un soldat (px, centre à centre)
const TOWER_ATTACK_RANGE = 45;

const SOLDIER_INTERVAL = 10;        // un soldat toutes les 10s par tour à soldats
const SOLDIER_HP = 60;
const SOLDIER_RANGE = 35;           // portée très faible
const SOLDIER_DAMAGE = 8;

// --- Niveaux ---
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
  {
    name: 'Niveau 3',
    path: [
      { x: -1, y: 3 }, { x: 5, y: 3 }, { x: 5, y: 8 }, { x: 12, y: 8 },
      { x: 12, y: 3 }, { x: 18, y: 3 }, { x: 18, y: 11 }, { x: 1, y: 11 },
      { x: 1, y: 14 }, { x: 19, y: 14 },
    ],
    blockedRatio: [0.2, 0.4], // 20 à 40% du chemin bloqué aléatoirement
    waves: [
      [{ type: 'normal', count: 8 }],
      [{ type: 'normal', count: 8 }, { type: 'fast', count: 4 }],
      [{ type: 'undead', count: 6 }, { type: 'normal', count: 8 }],
      [{ type: 'tank', count: 6 }, { type: 'normal', count: 6 }],
      [{ type: 'undead', count: 8 }, { type: 'fast', count: 6 }, { type: 'normal', count: 8 }],
      [{ type: 'tank', count: 8 }, { type: 'undead', count: 8 }],
      [{ type: 'tank', count: 10 }, { type: 'undead', count: 10 }, { type: 'fast', count: 10 }, { type: 'normal', count: 10 }],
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
let blockedCells = new Set();       // cases du chemin bloquées (niveau 3)
let blockedBuildCells = new Set();  // cases où la construction est interdite (niveau 3)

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

// Bloque aléatoirement entre 20% et 40% du chemin (niveau 3 uniquement)
function computeBlocked() {
  blockedCells = new Set();
  blockedBuildCells = new Set();
  const lvl = LEVELS[state.level - 1];
  if (!lvl || !lvl.blockedRatio) return;
  const cells = [...pathCells];
  const [min, max] = lvl.blockedRatio;
  const ratio = min + Math.random() * (max - min);
  const count = Math.max(1, Math.round(cells.length * ratio));
  while (blockedCells.size < count) {
    blockedCells.add(cells[Math.floor(Math.random() * cells.length)]);
  }
  // Construction interdite sur le tronçon bloqué et autour (8 voisins)
  for (const key of blockedCells) {
    const [x, y] = key.split(',').map(Number);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        blockedBuildCells.add((x + dx) + ',' + (y + dy));
      }
    }
  }
}

// Point du chemin le plus proche d'une position (pour l'apparition des soldats)
function nearestPointOnPath(px, py) {
  let best = waypoints[0];
  let bestDist = Infinity;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((px - a.x) * abx + (py - a.y) * aby) / (abx * abx + aby * aby)));
    const cx = a.x + abx * t;
    const cy = a.y + aby * t;
    const d = Math.hypot(px - cx, py - cy);
    if (d < bestDist) { bestDist = d; best = { x: cx, y: cy }; }
  }
  return best;
}

// --- Monstres (ennemis) ---
const ENEMY_TYPES = {
  normal: { name: 'Gobelin',       hp: 40,  speed: 55,  reward: 20, radius: 10, color: '#27ae60', attack: 4  },
  fast:   { name: 'Chauve-souris', hp: 30,  speed: 100, reward: 12, radius: 8,  color: '#e67e22', attack: 3  },
  tank:   { name: 'Golem',         hp: 204, speed: 28,  reward: 30, radius: 13, color: '#7f8c8d', attack: 12 },
  undead: { name: 'Mort-vivant',   hp: 60,  speed: 40,  reward: 35, radius: 11, color: '#6c3483', attack: 6  }, // ressuscite 1 fois
};

// --- Tours ---
const TOWER_TYPES = {
  cannon:  { name: "Tour d'archers",    cost: 30, range: 110, damage: 12, fireRate: 0.6, color: '#5d6d7e', core: '#aab7b8', max: 6, hp: 100 },
  zone:    { name: 'Cristal arcanique', cost: 60, radius: 75, dps: 9, color: '#8e44ad', core: '#d2b4de', max: 6, hp: 100 },
  soldier: { name: 'Tour à soldats',    cost: 70, color: '#8e5a2b', core: '#d7b899', max: 4, hp: 120 },
};

const UPGRADE_COST = 40; // coût d'une amélioration (niveaux 2 et 3)

const SPAWN_INTERVAL = 0.9;
const WAVE_DELAY = 4;
const waveBonus = (wave) => 15 + 5 * wave;

// --- État du jeu ---
const state = {
  started: false,
  level: 0,
  gold: 100,
  lives: 20,
  wave: 1,
  speed: 1,
  towers: [],
  enemies: [],
  projectiles: [],
  spawnQueue: [],
  spawnTimer: 0,
  betweenWaves: 2,
  waveActive: false,
  selectedTower: 'cannon',
  gameOver: false,
  victory: false,
  endShown: false,
};

// --- Scores (localStorage : persistant entre les sessions, un top 10 PAR niveau) ---
function loadScores() {
  try {
    const parsed = JSON.parse(localStorage.getItem('td_scores'));
    if (parsed && !Array.isArray(parsed)) return parsed;
  } catch (e) { /* ignore */ }
  return { 1: [], 2: [], 3: [] };
}
function loadPlayerName() {
  try { return localStorage.getItem('td_player_name') || ''; } catch (e) { return ''; }
}
function saveScore(name, score, victory) {
  const all = loadScores();
  const list = all[state.level] || (all[state.level] = []);
  list.push({ name, score, victory, date: new Date().toISOString() });
  list.sort((a, b) => b.score - a.score);
  all[state.level] = list.slice(0, 10); // top 10 du niveau
  try {
    localStorage.setItem('td_scores', JSON.stringify(all));
    localStorage.setItem('td_player_name', name); // nom associé à l'appareil
  } catch (e) { /* stockage indisponible : on ignore */ }
}
function computeScore() {
  const cleared = state.victory ? currentWaves().length : state.wave - 1;
  return cleared * 150 + state.lives * 100 + state.gold + (state.victory ? 500 : 0);
}
function renderScores() {
  const all = loadScores();
  // Deux tableaux (menu + écran de fin), chacun avec 3 colonnes : une liste par niveau
  for (const prefix of ['score-list-', 'end-score-list-']) {
    for (let lvl = 1; lvl <= 3; lvl++) {
      const ol = document.getElementById(prefix + lvl);
      if (!ol) continue;
      ol.innerHTML = '';
      const scores = all[lvl] || [];
      if (scores.length === 0) {
        const li = document.createElement('li');
        li.textContent = '—';
        ol.appendChild(li);
        continue;
      }
      scores.forEach((s) => {
        const li = document.createElement('li');
        li.textContent = `${s.name} — ${s.score} pts${s.victory ? ' 🏆' : ''}`;
        ol.appendChild(li);
      });
    }
  }
}

function loadLevel(n) {
  computePath(LEVELS[n - 1].path);
  state.started = true;
  state.level = n;
  state.gold = 100;
  state.lives = 20;
  state.wave = 1;
  state.speed = 1;
  state.towers = [];
  state.enemies = [];
  state.projectiles = [];
  state.spawnQueue = [];
  state.spawnTimer = 0;
  state.betweenWaves = 2;
  state.waveActive = false;
  state.gameOver = false;
  state.victory = false;
  state.endShown = false;
  computeBlocked();
  if (n < 3 && state.selectedTower === 'soldier') selectTower('cannon');
  document.getElementById('level').textContent = LEVELS[n - 1].name;
  document.getElementById('btn-speed').textContent = '⏩ Vitesse x1';
  document.getElementById('menu').style.display = 'none';
  document.getElementById('endmenu').style.display = 'none';
}

// --- Menu de sélection du niveau ---
document.getElementById('btn-level1').addEventListener('click', () => loadLevel(1));
document.getElementById('btn-level2').addEventListener('click', () => loadLevel(2));
document.getElementById('btn-level3').addEventListener('click', () => loadLevel(3));
computePath(LEVELS[0].path); // affiche le chemin du niveau 1 derrière le menu
renderScores();

// --- Écran de fin + enregistrement du score ---
function showEndScreen() {
  if (state.endShown) return;
  state.endShown = true;
  document.getElementById('end-result').textContent = state.victory ? '🏆 VICTOIRE !' : '💀 GAME OVER';
  document.getElementById('end-score').textContent = computeScore();
  document.getElementById('player-name').value = loadPlayerName();
  document.getElementById('btn-save-score').textContent = '💾 Enregistrer dans le top 10';
  document.getElementById('endmenu').style.display = 'flex';
}
document.getElementById('btn-save-score').addEventListener('click', () => {
  const name = document.getElementById('player-name').value.trim() || 'Anonyme';
  saveScore(name, computeScore(), state.victory);
  renderScores();
  document.getElementById('btn-save-score').textContent = '✅ Score enregistré !';
});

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
    reward: t.reward, radius: t.radius, color: t.color, attack: t.attack,
    revived: false,
  });
}

function removeEnemy(e) {
  const idx = state.enemies.indexOf(e);
  if (idx !== -1) state.enemies.splice(idx, 1);
  state.gold += e.reward;
}

// Inflige des dégâts ; le mort-vivant ressuscite une fois avant de mourir
function damageEnemy(e, amount) {
  e.hp -= amount;
  if (e.hp <= 0) {
    if (e.revived || e.type !== 'undead') removeEnemy(e);
    else { e.revived = true; e.hp = e.maxHp; } // première mort : il ressuscite
  }
}

function placeTower(col, row) {
  const type = TOWER_TYPES[state.selectedTower];
  if (state.selectedTower === 'soldier' && state.level !== 3) return; // tour à soldats : niveau 3 uniquement
  const key = col + ',' + row;
  if (pathCells.has(key)) return;
  if (blockedBuildCells.has(key)) return; // tronçon bloqué (niveau 3)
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
    hp: type.hp,
    maxHp: type.hp,
    soldiers: [],
    soldierTimer: SOLDIER_INTERVAL,
    soldierDamage: SOLDIER_DAMAGE,
  };
  // Les stats effectives sont copiées sur la tour (elles pourront être améliorées)
  if (tower.type === 'cannon') {
    tower.range = type.range;
    tower.damage = type.damage;
    tower.fireRate = type.fireRate;
  } else if (tower.type === 'zone') {
    tower.radius = type.radius;
    tower.dps = type.dps;
  }
  state.towers.push(tower);
}

// --- Amélioration d'une tour (niveaux 2 et 3, UNE seule fois) ---
function tryUpgrade(tower) {
  if (state.level < 2) return;        // améliorations à partir du niveau 2
  if (tower.level >= 2) return;       // déjà améliorée
  if (state.gold < UPGRADE_COST) return;
  state.gold -= UPGRADE_COST;
  tower.level = 2;
  tower.maxHp += 50;                  // la tour améliorée est aussi plus solide
  tower.hp += 50;
  if (tower.type === 'cannon') {
    tower.damage = Math.round(tower.damage * 1.5); // 12 -> 18
    tower.range = Math.round(tower.range * 1.2);   // 110 -> 132
  } else if (tower.type === 'zone') {
    tower.dps = Math.round(tower.dps * 1.5);       // 9 -> 14
    tower.radius = Math.round(tower.radius * 1.2); // 75 -> 90
  } else {
    tower.soldierDamage = 12; // soldats niveau 2 : 8 -> 12 dégâts (et 2 soldats au lieu d'1)
  }
}

// --- Sélection du type de tour : boutons ou touches 1 / 2 / 3 ---
function selectTower(name) {
  if (name === 'soldier' && state.level < 3) return; // tour à soldats : niveau 3 uniquement
  state.selectedTower = name;
  document.querySelectorAll('.tower-btn[data-tower]').forEach(b =>
    b.classList.toggle('selected', b.dataset.tower === name));
}
document.getElementById('btn-cannon').addEventListener('click', () => selectTower('cannon'));
document.getElementById('btn-zone').addEventListener('click', () => selectTower('zone'));
document.getElementById('btn-soldier').addEventListener('click', () => selectTower('soldier'));
document.addEventListener('keydown', (e) => {
  if (e.key === '1') selectTower('cannon');
  if (e.key === '2') selectTower('zone');
  if (e.key === '3') selectTower('soldier');
});

// --- Vitesse du jeu : x1 -> x2 -> x3 -> x1 ---
document.getElementById('btn-speed').addEventListener('click', () => {
  state.speed = state.speed >= 3 ? 1 : state.speed + 1;
  document.getElementById('btn-speed').textContent = `⏩ Vitesse x${state.speed}`;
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
      state.waveActive = false;
      state.gold += waveBonus(state.wave);
      if (state.wave >= currentWaves().length) {
        state.victory = true;
        showEndScreen();
        return;
      }
      state.wave++;
      state.betweenWaves = WAVE_DELAY;
    } else {
      state.betweenWaves -= dt;
      if (state.betweenWaves <= 0) {
        startWave(state.wave);
        state.betweenWaves = WAVE_DELAY;
      }
    }
  }

  // Apparition des monstres
  if (state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy(state.spawnQueue.shift());
      state.spawnTimer = SPAWN_INTERVAL;
    }
  }

  // Déplacement des monstres le long du chemin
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
          showEndScreen();
          return;
        }
        continue;
      }
    } else {
      e.x += (dx / dist) * step;
      e.y += (dy / dist) * step;
    }
  }

  // Les monstres attaquent la tour OU le soldat le plus proche à portée
  for (const e of state.enemies) {
    let target = null;
    let bestDist = Infinity;
    const consider = (t) => {
      const d = Math.hypot(e.x - t.x, e.y - t.y);
      if (d <= TOWER_ATTACK_RANGE && d < bestDist) { bestDist = d; target = t; }
    };
    for (const t of state.towers) {
      consider(t);
      for (const s of t.soldiers) consider(s);
    }
    if (!target) continue;
    target.hp -= e.attack * dt;
    if (target.hp <= 0) {
      if (target.soldiers) {
        // la tour est détruite
        const i = state.towers.indexOf(target);
        if (i !== -1) state.towers.splice(i, 1);
      } else {
        // le soldat est tué
        for (const t of state.towers) {
          const i = t.soldiers.indexOf(target);
          if (i !== -1) { t.soldiers.splice(i, 1); break; }
        }
      }
    }
  }

  // Tours à soldats : un soldat apparaît sur le chemin toutes les 10s s'il y a de la place
  for (const t of state.towers) {
    if (t.type !== 'soldier') continue;
    t.soldierTimer -= dt;
    if (t.soldierTimer <= 0 && t.soldiers.length < t.level) { // niveau 1 : 1 soldat, niveau 2 : 2
      const spawn = nearestPointOnPath(t.x, t.y);
      t.soldiers.push({
        x: spawn.x,
        y: spawn.y,
        postX: t.x + 26,
        postY: t.y + (t.soldiers.length === 0 ? -12 : 12),
        hp: SOLDIER_HP,
        maxHp: SOLDIER_HP,
        damage: t.soldierDamage,
        range: SOLDIER_RANGE,
        cooldown: 0,
      });
      t.soldierTimer = SOLDIER_INTERVAL;
    }
    // Les soldats rejoignent leur poste à côté de la tour, puis tirent à courte portée
    for (const s of t.soldiers) {
      const dPost = Math.hypot(s.postX - s.x, s.postY - s.y);
      if (dPost > 4) {
        const step = Math.min(80 * dt, dPost);
        s.x += (s.postX - s.x) / dPost * step;
        s.y += (s.postY - s.y) / dPost * step;
      } else {
        s.cooldown -= dt;
        if (s.cooldown <= 0) {
          let best = null;
          let bd = Infinity;
          for (const e of state.enemies) {
            const d = Math.hypot(e.x - s.x, e.y - s.y);
            if (d <= s.range && d < bd) { best = e; bd = d; }
          }
          if (best) {
            state.projectiles.push({ x: s.x, y: s.y, target: best, damage: s.damage, speed: 300 });
            s.cooldown = 1;
          }
        }
      }
    }
  }

  // Tours "zone" (cristal) : dégâts dans le temps
  for (const t of state.towers) {
    if (t.type !== 'zone') continue;
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (Math.hypot(e.x - t.x, e.y - t.y) <= t.radius) damageEnemy(e, t.dps * dt);
    }
  }

  // Tours "cannon" (archers) : tir sur le monstre le plus avancé à portée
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
      state.projectiles.push({ x: t.x, y: t.y - 10, target: best, damage: t.damage, speed: 300 });
      t.cooldown = 1 / t.fireRate;
    }
  }

  // Déplacement des projectiles (flèches) et dégâts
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
      state.projectiles.splice(i, 1);
      damageEnemy(p.target, p.damage);
    } else {
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
    }
  }
}

// --- Dessin ---
function drawTower(t) {
  const type = TOWER_TYPES[t.type];
  if (t.type === 'cannon') {
    // Tour d'archers : corps de château avec créneaux
    ctx.fillStyle = type.color;
    ctx.fillRect(t.x - 12, t.y - 6, 24, 20);
    ctx.fillRect(t.x - 14, t.y - 13, 7, 8);
    ctx.fillRect(t.x - 3.5, t.y - 13, 7, 8);
    ctx.fillRect(t.x + 7, t.y - 13, 7, 8);
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(t.x - 4, t.y + 6, 8, 8); // porte
    ctx.fillStyle = type.core;
    ctx.fillRect(t.x - 2, t.y - 4, 4, 4); // fenêtre
  } else if (t.type === 'zone') {
    // Cristal arcanique : losange violet
    ctx.fillStyle = type.color;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y - 16);
    ctx.lineTo(t.x + 12, t.y);
    ctx.lineTo(t.x, t.y + 16);
    ctx.lineTo(t.x - 12, t.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = type.core;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y - 8);
    ctx.lineTo(t.x + 6, t.y);
    ctx.lineTo(t.x, t.y + 8);
    ctx.lineTo(t.x - 6, t.y);
    ctx.closePath();
    ctx.fill();
  } else {
    // Tour à soldats : caserne avec toit
    ctx.fillStyle = type.color;
    ctx.fillRect(t.x - 12, t.y - 4, 24, 18); // corps
    ctx.beginPath();
    ctx.moveTo(t.x - 14, t.y - 4);
    ctx.lineTo(t.x, t.y - 16);
    ctx.lineTo(t.x + 14, t.y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = type.core;
    ctx.fillRect(t.x - 3, t.y + 4, 6, 10); // porte
  }
  // Anneau doré = améliorée
  if (t.level >= 2) {
    ctx.strokeStyle = '#ffd24a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 19, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Barre de vie de la tour
  ctx.fillStyle = '#222';
  ctx.fillRect(t.x - 14, t.y - 24, 28, 4);
  ctx.fillStyle = t.hp / t.maxHp > 0.3 ? '#2ecc71' : '#e74c3c';
  ctx.fillRect(t.x - 14, t.y - 24, 28 * Math.max(0, t.hp / t.maxHp), 4);
  // Soldats postés
  for (const s of t.soldiers) {
    ctx.fillStyle = '#2980b9';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d6eaf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x + 3, s.y - 3);
    ctx.lineTo(s.x + 10, s.y - 10); // épée
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.fillRect(s.x - 7, s.y - 12, 14, 3);
    ctx.fillStyle = '#2ecc71';
    ctx.fillRect(s.x - 7, s.y - 12, 14 * Math.max(0, s.hp / s.maxHp), 3);
  }
}

function drawEnemy(e) {
  ctx.fillStyle = e.color;
  if (e.type === 'tank') {
    // Golem : gros bloc de pierre avec des yeux rouges
    ctx.fillRect(e.x - e.radius, e.y - e.radius, e.radius * 2, e.radius * 2);
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(e.x - 6, e.y - 4, 4, 4);
    ctx.fillRect(e.x + 2, e.y - 4, 4, 4);
  } else if (e.type === 'fast') {
    // Chauve-souris : triangle
    ctx.beginPath();
    ctx.moveTo(e.x + e.radius, e.y);
    ctx.lineTo(e.x - e.radius, e.y - e.radius);
    ctx.lineTo(e.x - e.radius, e.y + e.radius);
    ctx.closePath();
    ctx.fill();
  } else if (e.type === 'undead') {
    // Mort-vivant : cercle violet sombre, yeux blancs en croix
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d2b4de';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(e.x - 5, e.y - 3); ctx.lineTo(e.x - 1, e.y - 3);
    ctx.moveTo(e.x - 3, e.y - 5); ctx.lineTo(e.x - 3, e.y - 1);
    ctx.moveTo(e.x + 1, e.y - 3); ctx.lineTo(e.x + 5, e.y - 3);
    ctx.moveTo(e.x + 3, e.y - 5); ctx.lineTo(e.x + 3, e.y - 1);
    ctx.stroke();
    if (e.revived) { // déjà ressuscité : contour rouge
      ctx.strokeStyle = '#e74c3c';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Gobelin : cercle avec deux oreilles pointues
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(e.x - e.radius + 2, e.y - e.radius + 2);
    ctx.lineTo(e.x - e.radius - 3, e.y - e.radius - 7);
    ctx.lineTo(e.x - e.radius + 6, e.y - e.radius - 3);
    ctx.moveTo(e.x + e.radius - 2, e.y - e.radius + 2);
    ctx.lineTo(e.x + e.radius + 3, e.y - e.radius - 7);
    ctx.lineTo(e.x + e.radius - 6, e.y - e.radius - 3);
    ctx.fill();
  }
  // Barre de vie du monstre
  ctx.fillStyle = '#222';
  ctx.fillRect(e.x - 12, e.y - e.radius - 10, 24, 4);
  ctx.fillStyle = '#2ecc71';
  ctx.fillRect(e.x - 12, e.y - e.radius - 10, 24 * Math.max(0, e.hp / e.maxHp), 4);
}

function draw() {
  // Herbe
  ctx.fillStyle = '#3f7a3f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Chemin de terre
  ctx.strokeStyle = '#c2a06b';
  ctx.lineWidth = CELL - 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(waypoints[0].x, waypoints[0].y);
  for (const w of waypoints.slice(1)) ctx.lineTo(w.x, w.y);
  ctx.stroke();

  // Tronçons bloqués (niveau 3) : remblais infranchissables à la construction
  for (const key of blockedCells) {
    const [x, y] = key.split(',').map(Number);
    ctx.fillStyle = '#4d4d4d';
    ctx.fillRect(x * CELL + 3, y * CELL + 3, CELL - 6, CELL - 6);
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 2;
    ctx.strokeRect(x * CELL + 3, y * CELL + 3, CELL - 6, CELL - 6);
    ctx.beginPath();
    ctx.moveTo(x * CELL + 8, y * CELL + 8);
    ctx.lineTo(x * CELL + CELL - 8, y * CELL + CELL - 8);
    ctx.moveTo(x * CELL + CELL - 8, y * CELL + 8);
    ctx.lineTo(x * CELL + 8, y * CELL + CELL - 8);
    ctx.stroke();
  }

  // Zones d'effet des cristaux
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

  // Tours + soldats
  for (const t of state.towers) drawTower(t);

  // Monstres
  for (const e of state.enemies) drawEnemy(e);

  // Flèches
  ctx.fillStyle = '#f1c40f';
  for (const p of state.projectiles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Écran de fin (le détail + formulaire de score est dans #endmenu)
  if (state.gameOver || state.victory) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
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
    msg.textContent = `Monstres restants : ${state.spawnQueue.length + state.enemies.length}`;

  // Compteurs de tours posées (max par type) + état des boutons
  for (const name of Object.keys(TOWER_TYPES)) {
    const type = TOWER_TYPES[name];
    const placed = state.towers.filter(t => t.type === name).length;
    document.getElementById('count-' + name).textContent = `${placed}/${type.max}`;
    const btn = document.getElementById('btn-' + name);
    btn.classList.toggle('maxed', placed >= type.max);
    btn.classList.toggle('poor', state.gold < type.cost);
    // Tour à soldats verrouillée hors niveau 3
    btn.classList.toggle('locked', name === 'soldier' && state.level < 3);
  }
}

// --- Boucle principale (dt multiplié par la vitesse choisie) ---
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.1) * state.speed;
  lastTime = now;
  update(dt);
  draw();
  drawHud();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
