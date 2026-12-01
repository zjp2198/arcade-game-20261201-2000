// Starfall Harvest — boot, game loop, and the headless self-test. One clear
// job: wire the canvas, input, world and renderer together, and run the
// frames. Also honours ?shot= (frozen screenshot scenes) and ?selftest=1.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seedParam = parseInt(params.get('seed') || '20261201', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 20261201;
const shotParam = params.get('shot');
const selftest = params.get('selftest') === '1';

const world = createWorld(seed);
Input.attach(canvas);

// Resize the canvas element to the window while the game logic always
// works in its fixed 1280x800 logical space.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / CONFIG.WIDTH, window.innerHeight / CONFIG.HEIGHT);
  canvas.style.width = Math.floor(CONFIG.WIDTH * scale) + 'px';
  canvas.style.height = Math.floor(CONFIG.HEIGHT * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// First gesture unlocks audio (autoplay policy) and starts the game.
function firstGesture() {
  AudioSys.ensure();
}
window.addEventListener('pointerdown', firstGesture, { once: true });
window.addEventListener('keydown', firstGesture, { once: true });

function handlePhaseKeys() {
  if (Input.wasPressed('KeyM')) {
    AudioSys.ensure();
    AudioSys.toggleMute();
  }
  if (world.phase === 'title') {
    if (Input.wasPressed('Enter') || Input.mouseClicked) {
      AudioSys.ensure();
      startGame(world);
    }
    return;
  }
  if (world.phase === 'playing') {
    if (Input.wasPressed('KeyP') || Input.wasPressed('Escape')) {
      world.phase = 'paused';
    } else if (Input.wasPressed('KeyR')) {
      startGame(world);
    }
    return;
  }
  if (world.phase === 'paused') {
    if (Input.wasPressed('KeyP') || Input.wasPressed('Escape')) world.phase = 'playing';
    else if (Input.wasPressed('KeyR')) startGame(world);
    return;
  }
  if (world.phase === 'gameover') {
    if (Input.wasPressed('KeyR') || Input.wasPressed('Enter') || Input.mouseClicked) {
      startGame(world);
    }
  }
}

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  handlePhaseKeys();
  if (!shotParam) updateWorld(world, dt, Input);
  else world.time += dt; // frozen scene, but the sky still twinkles
  renderWorld(ctx, world);
  Input.endFrame();
  requestAnimationFrame(frame);
}

// Headless self-test: tick the real world with scripted input and report
// PASS/FAIL plus any window error into a DOM node the harness can read.
function runSelfTest() {
  const node = document.getElementById('selftest-result');
  const failures = [];
  const fail = (msg) => failures.push(msg);
  try {
    const w = createWorld(424242);
    if (w.phase !== 'title') fail('fresh world is not on the title screen');
    startGame(w);
    if (w.phase !== 'playing' || w.wave !== 1) fail('startGame did not begin wave 1');
    // Scripted play: fly in a circle, hold fire, catch shards, 12 seconds.
    const fake = {
      keys: Object.create(null),
      pressed: Object.create(null),
      mouseX: 640, mouseY: 300, mouseDown: true, mouseClicked: false,
      anyHeld(codes) { return codes.some((c) => !!this.keys[c]); },
      wasPressed() { return false; },
      endFrame() {},
    };
    const dt = 1 / 60;
    for (let i = 0; i < 720; i++) {
      const a = (i / 60) * 0.9;
      fake.mouseX = 640 + Math.cos(a) * 320;
      fake.mouseY = 380 + Math.sin(a) * 220;
      fake.keys.KeyD = Math.cos(a) > 0;
      fake.keys.KeyA = Math.cos(a) < 0;
      fake.keys.KeyW = Math.sin(a) < 0;
      fake.keys.KeyS = Math.sin(a) > 0;
      // Feed the skiff a shard it cannot miss, every 40 ticks.
      if (i % 40 === 0) spawnShard(w, w.player.x, w.player.y - 30);
      updateWorld(w, dt, fake);
      if (w.phase === 'gameover') break;
    }
    if (w.shardsCaught < 5) fail('too few shards caught: ' + w.shardsCaught);
    if (w.shotsFired < 20) fail('too few shots fired: ' + w.shotsFired);
    if (w.score <= 0) fail('score never increased');
    if (w.wave < 1) fail('wave never started');
    // Damage path: a wisp on top of the player must cost a life.
    const livesBefore = w.lives;
    w.player.invuln = 0;
    w.wisps.push({
      type: 'drifter', x: w.player.x, y: w.player.y, vx: 0, vy: 0,
      radius: 20, hp: 1, maxHp: 1, t: 0, swayAmp: 0, swaySpeed: 1,
      diveTimer: 99, diving: false, hitFlash: 0,
    });
    updateWorld(w, dt, fake);
    if (w.phase === 'playing' && w.lives !== livesBefore - 1) fail('wisp collision did not cost a life');
    // Game-over path: burn the remaining lives the same way.
    for (let n = 0; n < 6 && w.phase === 'playing'; n++) {
      w.player.invuln = 0;
      w.player.shield = 0;
      w.wisps.push({
        type: 'drifter', x: w.player.x, y: w.player.y, vx: 0, vy: 0,
        radius: 20, hp: 1, maxHp: 1, t: 0, swayAmp: 0, swaySpeed: 1,
        diveTimer: 99, diving: false, hitFlash: 0,
      });
      updateWorld(w, dt, fake);
    }
    if (w.phase !== 'gameover') fail('lives at zero did not end the game');
    if (!w.stats || w.stats.score !== w.score) fail('game-over stats missing or wrong');
    // Restart path.
    startGame(w);
    if (w.phase !== 'playing' || w.score !== 0 || w.lives !== CONFIG.START_LIVES) {
      fail('restart did not reset the game');
    }
    // Boss path: wave 5 must spawn the Gloom Maw.
    beginWave(w, 5);
    if (!w.boss || w.boss.type !== 'maw') fail('wave 5 did not spawn the boss');
    updateWorld(w, dt, fake);
    if (!w.boss) fail('boss vanished after one tick');
    // Shot scenes must all build without throwing.
    for (const name of ['start', 'play', 'boss', 'end']) {
      const sw = createWorld(7);
      setupShotScene(sw, name);
      renderWorld(ctx, sw);
    }
  } catch (e) {
    failures.push('exception: ' + (e && e.message ? e.message : String(e)));
  }
  const ok = failures.length === 0;
  node.textContent = (ok ? 'SELFTEST PASS' : 'SELFTEST FAIL: ' + failures.join(' | '));
  node.dataset.result = ok ? 'PASS' : 'FAIL';
  document.title = node.textContent;
}

window.addEventListener('error', (e) => {
  const node = document.getElementById('selftest-result');
  if (node) node.textContent = 'SELFTEST FAIL: window.onerror: ' + (e.message || 'unknown error');
});

// Boot.
if (selftest) {
  runSelfTest();
} else if (shotParam) {
  setupShotScene(world, shotParam);
}
requestAnimationFrame(frame);
