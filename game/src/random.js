// Starfall Harvest — seeded random numbers. One clear job: deterministic
// randomness so screenshot scenes (?seed=) and the self-test replay exactly.
function makeRng(seed) {
  let a = seed >>> 0;
  if (a === 0) a = 0x9e3779b9;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Range helper: rngRange(rng, min, max) -> [min, max).
function rngRange(rng, min, max) {
  return min + rng() * (max - min);
}

// Integer in [min, max] inclusive.
function rngInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick one element of an array.
function rngPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// True with probability p (0..1).
function rngChance(rng, p) {
  return rng() < p;
}

// Clamp a value into [min, max].
function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// Linear interpolation.
function lerp(a, b, t) {
  return a + (b - a) * t;
}
