// Starfall Harvest — the world simulation. One clear job: hold every entity
// and advance the game one tick at a time (move, spawn, collide, score).
// Rendering lives in render.js; this file never touches the canvas.

function createWorld(seed) {
  return {
    seed,
    rng: makeRng(seed),
    phase: 'title', // title | playing | paused | gameover
    time: 0,
    score: 0,
    bestWave: 0,
    lives: CONFIG.START_LIVES,
    wave: 0,
    waveState: 'idle', // idle | spawning | fighting | intermission | boss
    waveTimer: 0,
    spawnQueue: [],
    spawnTimer: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    shardsCaught: 0,
    shardsMissed: 0,
    shotsFired: 0,
    shotsHit: 0,
    nextExtraLifeAt: CONFIG.EXTRA_LIFE_EVERY,
    shardTimer: 0,
    shake: 0,
    flash: 0,
    player: {
      x: CONFIG.WIDTH / 2,
      y: CONFIG.HEIGHT - 140,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      fireCooldown: 0,
      invuln: 0,
      shield: 0,
      spreadTimer: 0,
      slowTimer: 0,
      alive: true,
    },
    shards: [],
    wisps: [],
    bullets: [],
    enemyOrbs: [],
    powerups: [],
    particles: [],
    popups: [],
    boss: null,
    stars: makeStarfield(seed),
    stats: null,
  };
}

// Three parallax star layers, fixed per seed.
function makeStarfield(seed) {
  const rng = makeRng(seed ^ 0x5f3759df);
  const layers = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = 46 + layer * 30;
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * CONFIG.WIDTH,
        y: rng() * CONFIG.HEIGHT,
        r: 0.6 + rng() * (0.9 + layer * 0.7),
        tw: rng() * Math.PI * 2,
        twSpeed: 0.6 + rng() * 1.8,
      });
    }
    layers.push({ depth: 0.12 + layer * 0.16, stars });
  }
  return layers;
}

function startGame(world) {
  const fresh = createWorld(world.seed);
  // Keep the seeded starfield so the title backdrop stays identical.
  fresh.stars = world.stars;
  Object.assign(world, fresh);
  world.phase = 'playing';
  beginWave(world, 1);
}

function beginWave(world, n) {
  world.wave = n;
  world.bestWave = Math.max(world.bestWave, n);
  world.waveState = 'spawning';
  world.spawnTimer = 0.4;
  world.spawnQueue = buildSpawnQueue(world, n);
  if (n % 5 === 0) {
    spawnBoss(world, n);
    world.waveState = 'boss';
  }
  AudioSys.waveFanfare();
}

function buildSpawnQueue(world, n) {
  const rng = world.rng;
  const queue = [];
  const count = 4 + n * 2;
  for (let i = 0; i < count; i++) {
    let type = 'drifter';
    const roll = rng();
    if (n >= 4 && roll < 0.18) type = 'shielded';
    else if (n >= 3 && roll < 0.38) type = 'splitter';
    else if (n >= 2 && roll < 0.62) type = 'dart';
    queue.push(type);
  }
  return queue;
}

function spawnBoss(world, n) {
  world.boss = {
    type: 'maw',
    x: CONFIG.WIDTH / 2,
    y: 150,
    vx: 90,
    hp: CONFIG.BOSS_BASE_HP + CONFIG.BOSS_HP_PER_WAVE * n,
    maxHp: CONFIG.BOSS_BASE_HP + CONFIG.BOSS_HP_PER_WAVE * n,
    radius: CONFIG.BOSS_RADIUS,
    fireTimer: 2.4,
    spawnTimer: 5,
    wobble: 0,
    hitFlash: 0,
  };
  AudioSys.bossRoar();
  addPopup(world, CONFIG.WIDTH / 2, 330, 'THE GLOOM MAW', '#ff2e88', 34);
}

function spawnWisp(world, type) {
  const rng = world.rng;
  const margin = 60;
  const wisp = {
    type,
    x: rngRange(rng, margin, CONFIG.WIDTH - margin),
    y: -30,
    vx: 0,
    vy: CONFIG.WISP_BASE_SPEED + CONFIG.WISP_SPEED_PER_WAVE * world.wave + rngRange(rng, 0, 30),
    radius: type === 'mini' ? CONFIG.WISP_MINI_RADIUS : CONFIG.WISP_RADIUS,
    hp: CONFIG.WISP_HP[type],
    maxHp: CONFIG.WISP_HP[type],
    t: rng() * Math.PI * 2,
    swayAmp: rngRange(rng, 24, 70),
    swaySpeed: rngRange(rng, 0.8, 2.2),
    diveTimer: rngRange(rng, 1.2, 2.6),
    diving: false,
    hitFlash: 0,
  };
  world.wisps.push(wisp);
}

function spawnShard(world, x, y) {
  const rng = world.rng;
  world.shards.push({
    x: x !== undefined ? x : rngRange(rng, 30, CONFIG.WIDTH - 30),
    y: y !== undefined ? y : -20,
    vy: CONFIG.SHARD_BASE_FALL + CONFIG.SHARD_FALL_PER_WAVE * world.wave + rngRange(rng, 0, 40),
    sway: rngRange(rng, 0.4, 1.4),
    phase: rng() * Math.PI * 2,
    rot: rng() * Math.PI,
    rotSpeed: rngRange(rng, -1.6, 1.6),
    value: 1,
  });
}

function spawnPowerup(world, x, y) {
  const kinds = ['spread', 'shield', 'slow'];
  const kind = rngPick(world.rng, kinds);
  world.powerups.push({ kind, x, y, vy: CONFIG.POWERUP_FALL, t: 0 });
}

function addParticles(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const s = rngRange(world.rng, speed * 0.3, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: CONFIG.PARTICLE_LIFE * rngRange(world.rng, 0.5, 1),
      maxLife: CONFIG.PARTICLE_LIFE,
      size: rngRange(world.rng, 2, 5.5),
      color,
    });
  }
}

function addPopup(world, x, y, text, color, size) {
  world.popups.push({ x, y, text, color, size: size || 18, life: CONFIG.POPUP_LIFE, maxLife: CONFIG.POPUP_LIFE });
}

function awardScore(world, base, x, y, label) {
  const mult = 1 + Math.floor(world.combo / 5);
  const gained = base * mult;
  world.score += gained;
  if (label !== false) {
    addPopup(world, x, y, '+' + gained + (mult > 1 ? '  x' + mult : ''), '#ffd94d', 18);
  }
  while (world.score >= world.nextExtraLifeAt) {
    world.nextExtraLifeAt += CONFIG.EXTRA_LIFE_EVERY;
    world.lives += 1;
    addPopup(world, world.player.x, world.player.y - 50, 'EXTRA LIFE!', '#ff4d6d', 26);
    AudioSys.extraLife();
  }
}

function catchShard(world, shard) {
  world.combo += 1;
  world.comboTimer = CONFIG.SHARD_COMBO_WINDOW;
  world.bestCombo = Math.max(world.bestCombo, world.combo);
  world.shardsCaught += 1;
  const gained = CONFIG.SHARD_SCORE + (world.combo - 1) * CONFIG.COMBO_BONUS_PER_STEP;
  world.score += gained;
  addPopup(world, shard.x, shard.y, '+' + gained, '#ffd94d', 16);
  addParticles(world, shard.x, shard.y, '#ffd94d', 10, 160);
  AudioSys.pickup(world.combo);
  while (world.score >= world.nextExtraLifeAt) {
    world.nextExtraLifeAt += CONFIG.EXTRA_LIFE_EVERY;
    world.lives += 1;
    addPopup(world, world.player.x, world.player.y - 50, 'EXTRA LIFE!', '#ff4d6d', 26);
    AudioSys.extraLife();
  }
}

function damagePlayer(world, x, y) {
  const p = world.player;
  if (p.invuln > 0 || world.phase !== 'playing') return;
  if (p.shield > 0) {
    p.shield -= 1;
    p.invuln = 1.2;
    addParticles(world, p.x, p.y, '#4d8dff', 22, 260);
    addPopup(world, p.x, p.y - 44, 'SHIELD DOWN', '#7db4ff', 20);
    AudioSys.wispPop();
    return;
  }
  world.lives -= 1;
  world.combo = 0;
  world.comboTimer = 0;
  p.invuln = CONFIG.PLAYER_INVULN_SECONDS;
  world.shake = 18;
  world.flash = 0.5;
  addParticles(world, p.x, p.y, '#37e6ff', 30, 320);
  addParticles(world, p.x, p.y, '#ff4d6d', 16, 240);
  AudioSys.playerHit();
  if (world.lives <= 0) endGame(world);
}

function endGame(world) {
  world.phase = 'gameover';
  world.player.alive = false;
  world.stats = {
    score: world.score,
    wave: world.bestWave,
    shards: world.shardsCaught,
    accuracy: world.shotsFired > 0 ? Math.round((100 * world.shotsHit) / world.shotsFired) : 0,
    bestCombo: world.bestCombo,
  };
  addParticles(world, world.player.x, world.player.y, '#37e6ff', 60, 420);
  AudioSys.gameOver();
}

function destroyWisp(world, wisp, index, byBullet) {
  world.wisps.splice(index, 1);
  const color = CONFIG.COLORS['wisp' + wisp.type.charAt(0).toUpperCase() + wisp.type.slice(1)] || '#c44dff';
  addParticles(world, wisp.x, wisp.y, color, 18, 240);
  awardScore(world, CONFIG.WISP_SCORE[wisp.type], wisp.x, wisp.y);
  AudioSys.wispPop();
  if (wisp.type === 'splitter') {
    for (let i = 0; i < 2; i++) {
      world.wisps.push({
        type: 'mini',
        x: wisp.x + (i === 0 ? -24 : 24),
        y: wisp.y,
        vx: i === 0 ? -70 : 70,
        vy: 90,
        radius: CONFIG.WISP_MINI_RADIUS,
        hp: 1, maxHp: 1,
        t: 0, swayAmp: 30, swaySpeed: 2.4,
        diveTimer: 99, diving: false, hitFlash: 0,
      });
    }
  }
  if (rngChance(world.rng, CONFIG.POWERUP_DROP_CHANCE)) {
    spawnPowerup(world, wisp.x, wisp.y);
  }
}

function fireBullet(world, angle, spreadOffset) {
  const p = world.player;
  const a = angle + (spreadOffset || 0);
  world.bullets.push({
    x: p.x + Math.cos(a) * 26,
    y: p.y + Math.sin(a) * 26,
    vx: Math.cos(a) * CONFIG.BULLET_SPEED,
    vy: Math.sin(a) * CONFIG.BULLET_SPEED,
    life: 1.4,
  });
  world.shotsFired += 1;
}

function updatePlayer(world, dt, input) {
  const p = world.player;
  if (!p.alive) return;
  let ax = 0;
  let ay = 0;
  if (input.anyHeld(['KeyA', 'ArrowLeft'])) ax -= 1;
  if (input.anyHeld(['KeyD', 'ArrowRight'])) ax += 1;
  if (input.anyHeld(['KeyW', 'ArrowUp'])) ay -= 1;
  if (input.anyHeld(['KeyS', 'ArrowDown'])) ay += 1;
  const len = Math.hypot(ax, ay) || 1;
  p.vx += (ax / len) * CONFIG.PLAYER_ACCEL * dt;
  p.vy += (ay / len) * CONFIG.PLAYER_ACCEL * dt;
  const drag = Math.exp(-CONFIG.PLAYER_DRAG * dt);
  p.vx *= drag;
  p.vy *= drag;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > CONFIG.PLAYER_SPEED) {
    p.vx = (p.vx / sp) * CONFIG.PLAYER_SPEED;
    p.vy = (p.vy / sp) * CONFIG.PLAYER_SPEED;
  }
  p.x = clamp(p.x + p.vx * dt, 30, CONFIG.WIDTH - 30);
  p.y = clamp(p.y + p.vy * dt, 60, CONFIG.HEIGHT - 30);
  // Aim at the mouse; the skiff's lantern points where you shoot.
  p.angle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);
  p.fireCooldown -= dt;
  if (p.invuln > 0) p.invuln -= dt;
  if (p.spreadTimer > 0) p.spreadTimer -= dt;
  if (p.slowTimer > 0) p.slowTimer -= dt;
  if (input.mouseDown && p.fireCooldown <= 0) {
    p.fireCooldown = CONFIG.PLAYER_FIRE_COOLDOWN;
    fireBullet(world, p.angle, 0);
    if (p.spreadTimer > 0) {
      fireBullet(world, p.angle, 0.22);
      fireBullet(world, p.angle, -0.22);
    }
    AudioSys.shoot();
  }
}

function updateWisps(world, dt, slow) {
  const p = world.player;
  for (let i = world.wisps.length - 1; i >= 0; i--) {
    const w = world.wisps[i];
    w.t += dt;
    if (w.hitFlash > 0) w.hitFlash -= dt;
    if (w.type === 'dart' && !w.diving) {
      w.diveTimer -= dt;
      if (w.diveTimer <= 0 && p.alive) {
        w.diving = true;
        const a = Math.atan2(p.y - w.y, p.x - w.x);
        w.vx = Math.cos(a) * 300;
        w.vy = Math.sin(a) * 300 + 60;
      }
    }
    if (w.diving) {
      w.x += w.vx * dt * slow;
      w.y += w.vy * dt * slow;
    } else {
      w.x += Math.sin(w.t * w.swaySpeed) * w.swayAmp * dt * slow;
      w.y += w.vy * dt * slow;
    }
    if (w.y > CONFIG.HEIGHT + 50 || w.x < -60 || w.x > CONFIG.WIDTH + 60) {
      world.wisps.splice(i, 1);
    }
  }
}

function updateBoss(world, dt, slow) {
  const b = world.boss;
  if (!b) return;
  b.wobble += dt;
  if (b.hitFlash > 0) b.hitFlash -= dt;
  b.x += b.vx * dt * slow;
  if (b.x < 120) { b.x = 120; b.vx = Math.abs(b.vx); }
  if (b.x > CONFIG.WIDTH - 120) { b.x = CONFIG.WIDTH - 120; b.vx = -Math.abs(b.vx); }
  b.y = 150 + Math.sin(b.wobble * 0.9) * 36;
  b.fireTimer -= dt;
  if (b.fireTimer <= 0) {
    b.fireTimer = 1.7;
    const orbs = 7;
    for (let i = 0; i < orbs; i++) {
      const a = (i / orbs) * Math.PI * 2 + b.wobble;
      world.enemyOrbs.push({
        x: b.x, y: b.y,
        vx: Math.cos(a) * 150,
        vy: Math.sin(a) * 150,
        radius: 9,
        life: 4,
      });
    }
    AudioSys.bossRoar();
  }
  b.spawnTimer -= dt;
  if (b.spawnTimer <= 0) {
    b.spawnTimer = 5.5;
    spawnWisp(world, 'drifter');
    spawnWisp(world, 'dart');
  }
}

function collide(world) {
  const p = world.player;
  // Bullets vs wisps and boss.
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    let spent = false;
    for (let j = world.wisps.length - 1; j >= 0; j--) {
      const w = world.wisps[j];
      const dx = b.x - w.x;
      const dy = b.y - w.y;
      const rr = b.life > 0 ? CONFIG.BULLET_RADIUS + w.radius : 0;
      if (dx * dx + dy * dy < rr * rr) {
        world.shotsHit += 1;
        w.hp -= 1;
        w.hitFlash = 0.12;
        addParticles(world, b.x, b.y, '#7df9ff', 5, 140);
        spent = true;
        if (w.hp <= 0) destroyWisp(world, w, j, true);
        break;
      }
    }
    if (!spent && world.boss) {
      const boss = world.boss;
      const dx = b.x - boss.x;
      const dy = b.y - boss.y;
      const rr = CONFIG.BULLET_RADIUS + boss.radius;
      if (dx * dx + dy * dy < rr * rr) {
        world.shotsHit += 1;
        boss.hp -= 1;
        boss.hitFlash = 0.1;
        addParticles(world, b.x, b.y, '#ff2e88', 6, 180);
        spent = true;
        if (boss.hp <= 0) {
          awardScore(world, CONFIG.BOSS_SCORE, boss.x, boss.y, true);
          addParticles(world, boss.x, boss.y, '#ff2e88', 60, 420);
          addParticles(world, boss.x, boss.y, '#ffd94d', 40, 320);
          world.shake = 22;
          world.boss = null;
          AudioSys.wispPop();
          AudioSys.waveFanfare();
        }
      }
    }
    if (spent) world.bullets.splice(i, 1);
  }
  if (!p.alive) return;
  // Shards vs player (catch).
  for (let i = world.shards.length - 1; i >= 0; i--) {
    const s = world.shards[i];
    const dx = s.x - p.x;
    const dy = s.y - p.y;
    const rr = CONFIG.SHARD_RADIUS + CONFIG.PLAYER_RADIUS;
    if (dx * dx + dy * dy < rr * rr) {
      world.shards.splice(i, 1);
      catchShard(world, s);
    }
  }
  // Wisps vs player (hurt).
  for (let i = world.wisps.length - 1; i >= 0; i--) {
    const w = world.wisps[i];
    const dx = w.x - p.x;
    const dy = w.y - p.y;
    const rr = w.radius + CONFIG.PLAYER_RADIUS - 6;
    if (dx * dx + dy * dy < rr * rr) {
      world.wisps.splice(i, 1);
      addParticles(world, w.x, w.y, '#ff4d6d', 14, 220);
      damagePlayer(world, w.x, w.y);
      if (world.phase !== 'playing') return;
    }
  }
  // Boss body vs player.
  if (world.boss) {
    const boss = world.boss;
    const dx = boss.x - p.x;
    const dy = boss.y - p.y;
    const rr = boss.radius + CONFIG.PLAYER_RADIUS - 14;
    if (dx * dx + dy * dy < rr * rr) damagePlayer(world, boss.x, boss.y);
  }
  // Enemy orbs vs player.
  for (let i = world.enemyOrbs.length - 1; i >= 0; i--) {
    const o = world.enemyOrbs[i];
    const dx = o.x - p.x;
    const dy = o.y - p.y;
    const rr = o.radius + CONFIG.PLAYER_RADIUS - 6;
    if (dx * dx + dy * dy < rr * rr) {
      world.enemyOrbs.splice(i, 1);
      damagePlayer(world, o.x, o.y);
      if (world.phase !== 'playing') return;
    }
  }
  // Power-ups vs player.
  for (let i = world.powerups.length - 1; i >= 0; i--) {
    const u = world.powerups[i];
    const dx = u.x - p.x;
    const dy = u.y - p.y;
    const rr = CONFIG.POWERUP_RADIUS + CONFIG.PLAYER_RADIUS;
    if (dx * dx + dy * dy < rr * rr) {
      world.powerups.splice(i, 1);
      applyPowerup(world, u);
    }
  }
}

function applyPowerup(world, u) {
  const p = world.player;
  if (u.kind === 'spread') {
    p.spreadTimer = CONFIG.SPREAD_SECONDS;
    addPopup(world, p.x, p.y - 44, 'SPREAD SHOT!', '#7df9ff', 22);
  } else if (u.kind === 'shield') {
    p.shield = CONFIG.SHIELD_HITS;
    addPopup(world, p.x, p.y - 44, 'SHIELD BUBBLE!', '#7db4ff', 22);
  } else {
    p.slowTimer = CONFIG.SLOW_SECONDS;
    addPopup(world, p.x, p.y - 44, 'SLOW TIME!', '#c44dff', 22);
  }
  addParticles(world, u.x, u.y, '#ffffff', 16, 200);
  AudioSys.powerup();
}

function updateWorld(world, dt, input) {
  world.time += dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - CONFIG.SHAKE_DECAY * world.shake * dt - 4 * dt);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt * 1.8);
  // Particles and popups always animate, even on the title screen.
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= Math.exp(-2 * dt);
    pt.vy *= Math.exp(-2 * dt);
    if (pt.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.popups.length - 1; i >= 0; i--) {
    const pp = world.popups[i];
    pp.life -= dt;
    pp.y -= 34 * dt;
    if (pp.life <= 0) world.popups.splice(i, 1);
  }
  if (world.phase !== 'playing') return;
  const slow = world.player.slowTimer > 0 ? CONFIG.SLOW_FACTOR : 1;
  // Combo decay.
  if (world.combo > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }
  updatePlayer(world, dt, input);
  // Shard rain.
  world.shardTimer -= dt;
  if (world.shardTimer <= 0) {
    world.shardTimer = Math.max(0.22, CONFIG.SHARD_SPAWN_INTERVAL - world.wave * 0.03);
    spawnShard(world);
    if (world.wave >= 3 && rngChance(world.rng, 0.4)) spawnShard(world);
  }
  for (let i = world.shards.length - 1; i >= 0; i--) {
    const s = world.shards[i];
    s.phase += dt;
    s.rot += s.rotSpeed * dt;
    s.y += s.vy * dt;
    s.x += Math.sin(s.phase * s.sway) * 26 * dt;
    if (s.y > CONFIG.HEIGHT + 24) {
      world.shards.splice(i, 1);
      world.shardsMissed += 1;
    }
  }
  // Wave spawning.
  if (world.waveState === 'spawning') {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0 && world.spawnQueue.length > 0) {
      spawnWisp(world, world.spawnQueue.shift());
      world.spawnTimer = rngRange(world.rng, 0.5, 1.1);
    }
    if (world.spawnQueue.length === 0) world.waveState = 'fighting';
  }
  updateWisps(world, dt, slow);
  updateBoss(world, dt, slow);
  // Bullets.
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.life <= 0 || b.x < -20 || b.x > CONFIG.WIDTH + 20 || b.y < -20 || b.y > CONFIG.HEIGHT + 20) {
      world.bullets.splice(i, 1);
    }
  }
  // Enemy orbs.
  for (let i = world.enemyOrbs.length - 1; i >= 0; i--) {
    const o = world.enemyOrbs[i];
    o.life -= dt;
    o.x += o.vx * dt * slow;
    o.y += o.vy * dt * slow;
    if (o.life <= 0 || o.x < -20 || o.x > CONFIG.WIDTH + 20 || o.y < -20 || o.y > CONFIG.HEIGHT + 20) {
      world.enemyOrbs.splice(i, 1);
    }
  }
  // Power-ups drift down and expire off-screen.
  for (let i = world.powerups.length - 1; i >= 0; i--) {
    const u = world.powerups[i];
    u.t += dt;
    u.y += u.vy * dt;
    if (u.y > CONFIG.HEIGHT + 24) world.powerups.splice(i, 1);
  }
  collide(world);
  if (world.phase !== 'playing') return;
  // Wave cleared?
  const fightingDone = world.waveState === 'fighting' && world.wisps.length === 0 && !world.boss;
  const bossDone = world.waveState === 'boss' && !world.boss && world.wisps.length === 0;
  if (fightingDone || bossDone) {
    world.score += CONFIG.WAVE_CLEAR_BONUS;
    addPopup(world, CONFIG.WIDTH / 2, 300, 'WAVE ' + world.wave + ' CLEAR  +' + CONFIG.WAVE_CLEAR_BONUS, '#7df9ff', 26);
    world.waveState = 'intermission';
    world.waveTimer = CONFIG.WAVE_INTERMISSION;
    AudioSys.waveFanfare();
  }
  if (world.waveState === 'intermission') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) beginWave(world, world.wave + 1);
  }
}
