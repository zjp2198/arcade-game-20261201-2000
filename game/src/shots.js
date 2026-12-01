// Starfall Harvest — deterministic screenshot scenes. One clear job: given
// ?shot=start|play|boss|end and ?seed=, arrange the world exactly so a
// screenshot shows the game at its best. Used only for screenshots.

// Scatter ambient shards and drifting wisps for a lively backdrop.
function scatterAmbient(world, shardCount, wispCount) {
  const rng = world.rng;
  for (let i = 0; i < shardCount; i++) {
    const s = {
      x: rngRange(rng, 60, CONFIG.WIDTH - 60),
      y: rngRange(rng, 90, CONFIG.HEIGHT - 220),
      vy: 90,
      sway: rngRange(rng, 0.4, 1.4),
      phase: rng() * Math.PI * 2,
      rot: rng() * Math.PI,
      rotSpeed: rngRange(rng, -1.6, 1.6),
      value: 1,
    };
    world.shards.push(s);
  }
  const types = ['drifter', 'dart', 'splitter', 'shielded'];
  for (let i = 0; i < wispCount; i++) {
    const type = types[i % types.length];
    world.wisps.push({
      type,
      x: rngRange(rng, 90, CONFIG.WIDTH - 90),
      y: rngRange(rng, 120, CONFIG.HEIGHT - 320),
      vx: 0,
      vy: 60,
      radius: CONFIG.WISP_RADIUS,
      hp: CONFIG.WISP_HP[type],
      maxHp: CONFIG.WISP_HP[type],
      t: rng() * Math.PI * 2,
      swayAmp: 40,
      swaySpeed: 1.4,
      diveTimer: 2,
      diving: false,
      hitFlash: 0,
    });
  }
}

function placePlayerFiring(world, x, y, aimX, aimY) {
  const p = world.player;
  p.x = x;
  p.y = y;
  p.angle = Math.atan2(aimY - y, aimX - x);
  // A fan of bolts mid-flight toward the aim point.
  const spread = [-0.22, 0, 0.22];
  for (const off of spread) {
    const a = p.angle + off;
    const dist = 90 + Math.abs(off) * 260;
    world.bullets.push({
      x: p.x + Math.cos(a) * dist,
      y: p.y + Math.sin(a) * dist,
      vx: Math.cos(a) * CONFIG.BULLET_SPEED,
      vy: Math.sin(a) * CONFIG.BULLET_SPEED,
      life: 1.2,
    });
  }
  addParticles(world, p.x + Math.cos(p.angle) * 34, p.y + Math.sin(p.angle) * 34, '#7df9ff', 8, 180);
}

// The four scenes the dossier screenshots are taken from.
function setupShotScene(world, shot) {
  const rng = world.rng;
  if (shot === 'start') {
    world.phase = 'title';
    world.time = 3.2;
    scatterAmbient(world, 9, 4);
    world.player.x = CONFIG.WIDTH / 2;
    world.player.y = CONFIG.HEIGHT - 120;
    return;
  }
  if (shot === 'play') {
    world.phase = 'playing';
    world.time = 24.6;
    world.score = 2450;
    world.lives = 3;
    world.wave = 3;
    world.bestWave = 3;
    world.combo = 12;
    world.comboTimer = 3.1;
    world.bestCombo = 14;
    world.shardsCaught = 31;
    world.shotsFired = 58;
    world.shotsHit = 41;
    world.player.spreadTimer = 6.5;
    scatterAmbient(world, 11, 6);
    placePlayerFiring(world, 560, 640, 760, 300);
    // A shard burst right above the skiff, about to be caught.
    for (let i = 0; i < 4; i++) {
      world.shards.push({
        x: 520 + i * 34,
        y: 520 - i * 26,
        vy: 110,
        sway: 1,
        phase: i,
        rot: i * 0.7,
        rotSpeed: 1,
        value: 1,
      });
    }
    // One power-up drifting down on the left.
    world.powerups.push({ kind: 'shield', x: 210, y: 380, vy: 62, t: 0.5 });
    addParticles(world, 760, 300, '#c44dff', 16, 240);
    addPopup(world, 760, 260, '+120', '#ffd94d', 20);
    return;
  }
  if (shot === 'boss') {
    world.phase = 'playing';
    world.time = 61.4;
    world.score = 8120;
    world.lives = 2;
    world.wave = 5;
    world.bestWave = 5;
    world.combo = 7;
    world.comboTimer = 2.4;
    world.bestCombo = 18;
    world.shardsCaught = 74;
    world.shotsFired = 210;
    world.shotsHit = 148;
    world.waveState = 'boss';
    spawnBoss(world, 5);
    world.boss.hp = 31;
    world.boss.x = 660;
    world.boss.y = 198;
    scatterAmbient(world, 8, 3);
    placePlayerFiring(world, 600, 660, 660, 300);
    // The Maw's radial orb ring, mid-flight.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.4;
      world.enemyOrbs.push({
        x: 660 + Math.cos(a) * 190,
        y: 198 + Math.sin(a) * 190,
        vx: Math.cos(a) * 150,
        vy: Math.sin(a) * 150,
        radius: 9,
        life: 3,
      });
    }
    addParticles(world, 660, 170, '#ff2e88', 20, 260);
    return;
  }
  if (shot === 'end') {
    world.phase = 'gameover';
    world.time = 96.2;
    world.score = 12480;
    world.lives = 0;
    world.wave = 6;
    world.bestWave = 6;
    world.bestCombo = 21;
    world.shardsCaught = 118;
    world.stats = {
      score: 12480,
      wave: 6,
      shards: 118,
      accuracy: 71,
      bestCombo: 21,
    };
    world.player.alive = false;
    scatterAmbient(world, 7, 3);
    addParticles(world, CONFIG.WIDTH / 2, CONFIG.HEIGHT - 160, '#37e6ff', 24, 300);
    return;
  }
  // Unknown shot: fall back to the title.
  world.phase = 'title';
  scatterAmbient(world, 9, 4);
}
