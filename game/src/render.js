// Starfall Harvest — canvas rendering. One clear job: draw the world, the
// HUD, and the title / pause / game-over screens. It never changes state.

function drawBackground(ctx, world) {
  const C = CONFIG.COLORS;
  const g = ctx.createLinearGradient(0, 0, 0, CONFIG.HEIGHT);
  g.addColorStop(0, C.skyTop);
  g.addColorStop(0.55, C.skyMid);
  g.addColorStop(1, C.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  // Aurora bands: slow sine ribbons, additive glow.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bands = [
    { color: C.auroraA, base: 150, amp: 46, speed: 0.11, alpha: 0.10 },
    { color: C.auroraB, base: 260, amp: 60, speed: 0.07, alpha: 0.09 },
    { color: C.auroraC, base: 380, amp: 40, speed: 0.15, alpha: 0.07 },
  ];
  for (const b of bands) {
    ctx.beginPath();
    ctx.moveTo(0, b.base);
    for (let x = 0; x <= CONFIG.WIDTH; x += 32) {
      const y = b.base + Math.sin(x * 0.004 + world.time * b.speed * 6) * b.amp
        + Math.sin(x * 0.011 - world.time * b.speed * 3) * 14;
      ctx.lineTo(x, y);
    }
    for (let x = CONFIG.WIDTH; x >= 0; x -= 32) {
      const y = b.base + 70 + Math.sin(x * 0.004 + world.time * b.speed * 6) * b.amp;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = hexWithAlpha(b.color, b.alpha);
    ctx.fill();
  }
  ctx.restore();
  // Parallax starfield.
  for (const layer of world.stars) {
    for (const s of layer.stars) {
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(s.tw + world.time * s.twSpeed));
      ctx.globalAlpha = tw * (0.35 + layer.depth);
      ctx.fillStyle = '#dfe8ff';
      ctx.beginPath();
      ctx.arc(s.x, (s.y + world.time * 6 * layer.depth) % CONFIG.HEIGHT, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function hexWithAlpha(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

function drawShard(ctx, s) {
  const C = CONFIG.COLORS;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.rot);
  ctx.shadowColor = C.shard;
  ctx.shadowBlur = 16;
  ctx.fillStyle = C.shard;
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(5, -5);
  ctx.lineTo(15, 0);
  ctx.lineTo(5, 5);
  ctx.lineTo(0, 15);
  ctx.lineTo(-5, 5);
  ctx.lineTo(-15, 0);
  ctx.lineTo(-5, -5);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = C.shardCore;
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWisp(ctx, w) {
  const C = CONFIG.COLORS;
  const color = {
    drifter: C.wispDrifter,
    dart: C.wispDart,
    splitter: C.wispSplitter,
    shielded: C.wispShielded,
    mini: C.wispMini,
  }[w.type] || C.wispDrifter;
  ctx.save();
  ctx.translate(w.x, w.y);
  const squash = 1 + 0.12 * Math.sin(w.t * 3);
  ctx.scale(squash, 1 / squash);
  ctx.shadowColor = color;
  ctx.shadowBlur = w.hitFlash > 0 ? 30 : 18;
  ctx.fillStyle = w.hitFlash > 0 ? '#ffffff' : color;
  // Ghost body: round head, wavy tail.
  ctx.beginPath();
  ctx.arc(0, -4, w.radius, Math.PI, 0);
  ctx.lineTo(w.radius, w.radius * 0.7);
  ctx.quadraticCurveTo(w.radius * 0.5, w.radius * 0.35, 0, w.radius * 0.7);
  ctx.quadraticCurveTo(-w.radius * 0.5, w.radius * 0.35, -w.radius, w.radius * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  // Eyes.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-7, -8, 3.4, 0, Math.PI * 2);
  ctx.arc(7, -8, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a0b2e';
  ctx.beginPath();
  ctx.arc(-7 + (w.diving ? 1.5 : 0), -8, 1.7, 0, Math.PI * 2);
  ctx.arc(7 + (w.diving ? 1.5 : 0), -8, 1.7, 0, Math.PI * 2);
  ctx.fill();
  if (w.type === 'shielded') {
    ctx.strokeStyle = hexWithAlpha(C.wispShielded, 0.85);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, w.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (w.type === 'dart') {
    ctx.strokeStyle = hexWithAlpha(C.wispDart, 0.7);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -w.radius - 8);
    ctx.lineTo(0, -w.radius - 18);
    ctx.stroke();
  }
  // HP pips for tough wisps.
  if (w.maxHp > 1) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < w.hp; i++) {
      ctx.beginPath();
      ctx.arc(-8 + i * 8, -w.radius - 12, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBoss(ctx, b) {
  const C = CONFIG.COLORS;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.shadowColor = C.boss;
  ctx.shadowBlur = b.hitFlash > 0 ? 46 : 30;
  ctx.fillStyle = b.hitFlash > 0 ? '#ff7ab8' : C.bossCore;
  ctx.beginPath();
  ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Rotating tooth ring.
  ctx.strokeStyle = C.boss;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, b.radius + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd7ea';
  const teeth = 12;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2 + b.wobble * 0.6;
    const tx = Math.cos(a) * (b.radius - 8);
    const ty = Math.sin(a) * (b.radius - 8);
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.lineTo(0, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Maw core: pulsing eye.
  const pulse = 1 + 0.15 * Math.sin(b.wobble * 4);
  ctx.fillStyle = '#ff5da2';
  ctx.beginPath();
  ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a0b2e';
  ctx.beginPath();
  ctx.arc(0, 0, 12 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Boss HP bar: bottom-center, clear of the score / combo HUD at the top.
  const bw = 420;
  const bx = (CONFIG.WIDTH - bw) / 2;
  const by = CONFIG.HEIGHT - 30;
  ctx.fillStyle = '#ffd7ea';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GLOOM MAW', CONFIG.WIDTH / 2, by - 8);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(bx - 4, by - 4, bw + 8, 20);
  ctx.fillStyle = '#3a0a24';
  ctx.fillRect(bx, by, bw, 12);
  ctx.fillStyle = C.boss;
  ctx.fillRect(bx, by, bw * Math.max(0, b.hp / b.maxHp), 12);
}

function drawPlayer(ctx, world) {
  const p = world.player;
  if (!p.alive) return;
  const C = CONFIG.COLORS;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Blink while invulnerable.
  if (p.invuln > 0 && Math.floor(world.time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  ctx.rotate(p.angle + Math.PI / 2);
  ctx.shadowColor = C.player;
  ctx.shadowBlur = 22;
  // Skiff hull.
  ctx.fillStyle = '#0e2a4a';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(14, 6);
  ctx.lineTo(9, 20);
  ctx.lineTo(-9, 20);
  ctx.lineTo(-14, 6);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = C.player;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Lantern orb at the bow.
  ctx.shadowColor = C.lantern;
  ctx.shadowBlur = 18;
  ctx.fillStyle = C.lantern;
  ctx.beginPath();
  ctx.arc(0, -14, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = C.playerCore;
  ctx.beginPath();
  ctx.arc(0, -14, 3, 0, Math.PI * 2);
  ctx.fill();
  // Engine glow.
  ctx.fillStyle = hexWithAlpha(C.player, 0.8);
  ctx.beginPath();
  ctx.moveTo(-6, 20);
  ctx.lineTo(0, 20 + 10 + Math.random() * 6);
  ctx.lineTo(6, 20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Shield bubble.
  if (p.shield > 0) {
    ctx.save();
    ctx.strokeStyle = hexWithAlpha('#7db4ff', 0.8);
    ctx.lineWidth = 3;
    ctx.shadowColor = '#7db4ff';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 36 + 3 * Math.sin(world.time * 5), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBullets(ctx, world) {
  const C = CONFIG.COLORS;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of world.bullets) {
    ctx.strokeStyle = C.bullet;
    ctx.lineWidth = 4;
    ctx.shadowColor = C.bullet;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (const o of world.enemyOrbs) {
    ctx.fillStyle = '#ff2e88';
    ctx.shadowColor = '#ff2e88';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd7ea';
    ctx.beginPath();
    ctx.arc(o.x, o.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPowerups(ctx, world) {
  for (const u of world.powerups) {
    const bob = Math.sin(u.t * 4) * 3;
    ctx.save();
    ctx.translate(u.x, u.y + bob);
    const colors = { spread: '#7df9ff', shield: '#7db4ff', slow: '#c44dff' };
    const color = colors[u.kind] || '#ffffff';
    const glyphs = { spread: '✦', shield: '◉', slow: '◷' };
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(8,8,32,0.9)';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyphs[u.kind] || '?', 0, 1);
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const pt of world.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * a + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawPopups(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const pp of world.popups) {
    const a = Math.max(0, pp.life / pp.maxLife);
    ctx.globalAlpha = Math.min(1, a * 1.6);
    ctx.font = 'bold ' + pp.size + 'px "Trebuchet MS", sans-serif';
    ctx.fillStyle = pp.color;
    ctx.shadowColor = pp.color;
    ctx.shadowBlur = 10;
    ctx.fillText(pp.text, pp.x, pp.y);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawHud(ctx, world) {
  const C = CONFIG.COLORS;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Lives: hearts, top-left.
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  for (let i = 0; i < Math.max(0, world.lives); i++) {
    ctx.fillStyle = C.heart;
    ctx.shadowColor = C.heart;
    ctx.shadowBlur = 10;
    ctx.fillText('♥', 26 + i * 34, 44);
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = C.textDim;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText('LIVES', 26, 66);
  // Score: top-center, big.
  ctx.textAlign = 'center';
  ctx.fillStyle = C.text;
  ctx.shadowColor = C.gold;
  ctx.shadowBlur = 14;
  ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
  ctx.fillText(String(world.score).padStart(6, '0'), CONFIG.WIDTH / 2, 46);
  ctx.shadowBlur = 0;
  ctx.fillStyle = C.textDim;
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.fillText('S C O R E', CONFIG.WIDTH / 2, 66);
  // Combo meter under the score.
  if (world.combo > 0) {
    const w = 180;
    const frac = Math.max(0, world.comboTimer / CONFIG.SHARD_COMBO_WINDOW);
    const bx = CONFIG.WIDTH / 2 - w / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(bx, 76, w, 7);
    ctx.fillStyle = world.combo >= 10 ? C.shard : C.auroraA;
    ctx.fillRect(bx, 76, w * frac, 7);
    ctx.fillStyle = C.gold;
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.fillText('COMBO x' + world.combo, CONFIG.WIDTH / 2, 100);
  }
  // Wave: top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = C.text;
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.fillText('WAVE ' + Math.max(1, world.wave), CONFIG.WIDTH - 26, 44);
  ctx.fillStyle = C.textDim;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText('BEST ' + Math.max(1, world.bestWave), CONFIG.WIDTH - 26, 66);
  // Active power-up timers, bottom-left.
  const p = world.player;
  let py = CONFIG.HEIGHT - 28;
  ctx.textAlign = 'left';
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  if (p.spreadTimer > 0) {
    ctx.fillStyle = '#7df9ff';
    ctx.fillText('✦ SPREAD ' + Math.ceil(p.spreadTimer) + 's', 26, py);
    py -= 22;
  }
  if (p.slowTimer > 0) {
    ctx.fillStyle = '#c44dff';
    ctx.fillText('◷ SLOW ' + Math.ceil(p.slowTimer) + 's', 26, py);
    py -= 22;
  }
  if (p.shield > 0) {
    ctx.fillStyle = '#7db4ff';
    ctx.fillText('◉ SHIELD READY', 26, py);
  }
  ctx.restore();
}

function drawTitle(ctx, world) {
  const C = CONFIG.COLORS;
  ctx.save();
  ctx.textAlign = 'center';
  // Big title with layered glow.
  ctx.shadowColor = C.auroraB;
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px "Trebuchet MS", sans-serif';
  ctx.fillText('STARFALL', CONFIG.WIDTH / 2, 250);
  ctx.shadowColor = C.gold;
  ctx.shadowBlur = 30;
  ctx.fillStyle = C.gold;
  ctx.fillText('HARVEST', CONFIG.WIDTH / 2, 340);
  ctx.shadowBlur = 0;
  ctx.fillStyle = C.textDim;
  ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
  ctx.fillText('Pilot the Dawn Runner. Catch the falling stars. Blast the void wisps.', CONFIG.WIDTH / 2, 392);
  // How to play card.
  ctx.fillStyle = 'rgba(8,8,36,0.72)';
  const cw = 620;
  const ch = 168;
  ctx.fillRect(CONFIG.WIDTH / 2 - cw / 2, 430, cw, ch);
  ctx.strokeStyle = hexWithAlpha(C.auroraA, 0.6);
  ctx.lineWidth = 2;
  ctx.strokeRect(CONFIG.WIDTH / 2 - cw / 2, 430, cw, ch);
  ctx.fillStyle = C.text;
  ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
  ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      HOLD CLICK — fire', CONFIG.WIDTH / 2, 470);
  ctx.fillText('Catch ✦ shards to build your combo chain', CONFIG.WIDTH / 2, 506);
  ctx.fillText('P — pause      M — mute      R — restart', CONFIG.WIDTH / 2, 542);
  ctx.fillStyle = C.shard;
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.fillText('Every 5000 points earns an extra life. Every 5th wave wakes the Gloom Maw.', CONFIG.WIDTH / 2, 576);
  // Blinking start prompt.
  const blink = 0.6 + 0.4 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.fillText('— CLICK OR PRESS ENTER TO LAUNCH —', CONFIG.WIDTH / 2, 668);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawPaused(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,5,20,0.66)';
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px "Trebuchet MS", sans-serif';
  ctx.fillText('PAUSED', CONFIG.WIDTH / 2, 360);
  ctx.fillStyle = CONFIG.COLORS.textDim;
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.fillText('Press P to resume — R to restart', CONFIG.WIDTH / 2, 410);
  ctx.restore();
}

function drawGameOver(ctx, world) {
  const s = world.stats || { score: world.score, wave: world.bestWave, shards: world.shardsCaught, accuracy: 0, bestCombo: world.bestCombo };
  const C = CONFIG.COLORS;
  ctx.save();
  ctx.fillStyle = 'rgba(5,5,20,0.72)';
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  ctx.textAlign = 'center';
  ctx.shadowColor = '#ff2e5e';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ff5c7a';
  ctx.font = 'bold 64px "Trebuchet MS", sans-serif';
  ctx.fillText('THE SKY GOES DARK', CONFIG.WIDTH / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = C.textDim;
  ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
  ctx.fillText('The Dawn Runner fades — but the stars remember.', CONFIG.WIDTH / 2, 250);
  // Final score card.
  ctx.fillStyle = 'rgba(8,8,36,0.85)';
  const cw = 560;
  const ch = 260;
  ctx.fillRect(CONFIG.WIDTH / 2 - cw / 2, 290, cw, ch);
  ctx.strokeStyle = hexWithAlpha(C.gold, 0.7);
  ctx.lineWidth = 2;
  ctx.strokeRect(CONFIG.WIDTH / 2 - cw / 2, 290, cw, ch);
  ctx.fillStyle = C.gold;
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.fillText('FINAL SCORE', CONFIG.WIDTH / 2, 330);
  ctx.shadowColor = C.gold;
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px "Trebuchet MS", sans-serif';
  ctx.fillText(String(s.score), CONFIG.WIDTH / 2, 392);
  ctx.shadowBlur = 0;
  ctx.fillStyle = C.text;
  ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
  const rows = [
    'Best wave reached:  ' + s.wave,
    'Star shards caught:  ' + s.shards,
    'Best combo chain:  x' + s.bestCombo,
    'Shot accuracy:  ' + s.accuracy + '%',
  ];
  rows.forEach((row, i) => ctx.fillText(row, CONFIG.WIDTH / 2, 436 + i * 28));
  const blink = 0.6 + 0.4 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  ctx.fillText('— CLICK OR PRESS R TO FLY AGAIN —', CONFIG.WIDTH / 2, 616);
  ctx.restore();
  ctx.globalAlpha = 1;
}

// One frame: background, entities, HUD, and the phase overlay.
function renderWorld(ctx, world) {
  ctx.save();
  if (world.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawBackground(ctx, world);
  for (const s of world.shards) drawShard(ctx, s);
  for (const u of world.powerups) drawPowerups(ctx, world);
  for (const w of world.wisps) drawWisp(ctx, w);
  if (world.boss) drawBoss(ctx, world.boss);
  drawBullets(ctx, world);
  drawPlayer(ctx, world);
  drawParticles(ctx, world);
  drawPopups(ctx, world);
  ctx.restore();
  if (world.flash > 0) {
    ctx.fillStyle = 'rgba(255,80,110,' + (world.flash * 0.35).toFixed(3) + ')';
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  }
  if (world.phase === 'playing' || world.phase === 'paused' || world.phase === 'gameover') {
    drawHud(ctx, world);
  }
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'paused') drawPaused(ctx, world);
  if (world.phase === 'gameover') drawGameOver(ctx, world);
}
