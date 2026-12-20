// The pond course: five lotus rings in order, dew on the low line,
// frogs guarding the surface and spider webs strung across the high line.
import { COURSE, FLIGHT, STAMINA, SCORE, clamp } from "./config.js";
import { makeRandom, range } from "./random.js";

export function buildCourse(seed) {
  const random = makeRandom(seed * 7919 + 17);
  const flowers = [];
  const lanes = [-16, 14, -6, 18, 0];
  for (let i = 0; i < 5; i++) {
    flowers.push({
      index: i, z: 760 + i * 880, x: lanes[i] + range(random, -3, 3),
      altitude: i % 2 === 0 ? 18 : 26, radius: 13, done: false, missed: false,
    });
  }
  const dew = [];
  for (let z = 260; z < COURSE.length - 240; z += 150) {
    dew.push({ z: z + range(random, -30, 30), x: range(random, -30, 30),
      altitude: range(random, 8, 30), taken: false, phase: random() * 6.28 });
  }
  const frogs = [];
  for (let i = 0; i < 9; i++) {
    frogs.push({ z: 520 + i * 520 + range(random, -70, 70),
      x: (i % 2 === 0 ? -1 : 1) * range(random, 17, 34),
      telegraph: 0, tongue: 0, cooldown: range(random, 0, 1.4), size: range(random, 0.85, 1.25) });
  }
  const webs = [];
  for (let i = 0; i < 6; i++) {
    webs.push({ z: 980 + i * 720 + range(random, -60, 60),
      x: range(random, -20, 20), altitude: range(random, 68, 88),
      radius: range(random, 15, 20), torn: false, phase: random() * 6.28 });
  }
  const pads = [];
  for (let i = 0; i < 260; i++) {
    pads.push({ z: range(random, -80, COURSE.length + 500), x: range(random, -88, 88),
      radius: range(random, 4, 13), notch: random() * 6.28, tone: random() });
  }
  const reeds = [];
  for (let i = 0; i < 150; i++) {
    reeds.push({ z: range(random, -60, COURSE.length + 500),
      x: (random() < 0.5 ? -1 : 1) * range(random, 48, 92),
      height: range(random, 16, 34), lean: range(random, -0.16, 0.16), phase: random() * 6.28 });
  }
  return { flowers, dew, frogs, webs, pads, reeds };
}

export function newPatrol(seed) {
  return {
    seed, course: buildCourse(seed), mode: "title", time: 0, elapsed: 0,
    x: 0, z: 0, altitude: 20, speed: FLIGHT.cruiseSpeed, bank: 0, steer: 0,
    stamina: STAMINA.max, hearts: 3, dewCount: 0, flowerIndex: 0,
    score: 0, hits: 0, wind: 0, windTimer: 5, message: "", messageTimer: 0,
    invulnerable: 0, finished: false, finalScore: 0, rippleTimer: 0, ripples: [],
  };
}

export function nextFlower(state) { return state.course.flowers[state.flowerIndex] || null; }

function say(state, text) { state.message = text; state.messageTimer = 2.6; }

function takeHit(state, cause) {
  if (state.invulnerable > 0 || state.finished) return;
  state.hearts -= 1; state.hits += 1; state.invulnerable = 1.6;
  state.score = Math.max(0, state.score - SCORE.hitPenalty);
  say(state, cause === "tongue" ? "Frog tongue! Shake free — hearts left " + state.hearts
    : "Tangled in a web! Hearts left " + state.hearts);
  if (state.hearts <= 0) restartFromFlower(state);
}

export function restartFromFlower(state) {
  const flower = nextFlower(state);
  state.z = flower ? Math.max(0, flower.z - 620) : 0;
  state.x = 0; state.altitude = 22; state.hearts = 3;
  state.stamina = Math.max(state.stamina, 55); state.invulnerable = 2;
  say(state, "Back to the last lotus — patrol on!");
}

export function updatePatrol(state, input, dt) {
  state.time += dt;
  if (state.messageTimer > 0) state.messageTimer -= dt;
  if (state.mode !== "play") return;
  state.elapsed += dt;
  if (state.invulnerable > 0) state.invulnerable -= dt;

  const steerTarget = (input.right ? 1 : 0) - (input.left ? 1 : 0) + input.mouseSteer;
  state.steer += (clamp(steerTarget, -1, 1) - state.steer) * Math.min(1, dt * 6);
  state.bank += (state.steer * FLIGHT.bankLimit - state.bank) * Math.min(1, dt * 5);

  const throttle = (input.faster ? 14 : 0) - (input.slower ? 14 : 0);
  const dashing = input.dash && state.stamina > 2;
  const speedTarget = dashing ? FLIGHT.dashSpeed
    : clamp(FLIGHT.cruiseSpeed + throttle, FLIGHT.minSpeed, FLIGHT.maxSpeed);
  state.speed += (speedTarget - state.speed) * Math.min(1, dt * 2.2);

  if (input.climb) state.altitude += FLIGHT.climbRate * dt;
  else state.altitude -= FLIGHT.sinkRate * dt * (state.altitude > FLIGHT.lowBand ? 1 : 0.35);
  state.altitude = clamp(state.altitude, FLIGHT.floor, FLIGHT.ceiling);

  state.windTimer -= dt;
  if (state.windTimer <= 0) { state.wind = (Math.sin(state.elapsed * 1.7) > 0 ? 1 : -1) * 9; state.windTimer = 6; }
  state.wind *= Math.pow(0.55, dt);
  state.x += (state.steer * FLIGHT.steerRate + state.wind) * dt;
  state.x = clamp(state.x, -COURSE.halfWidth, COURSE.halfWidth);
  state.z += state.speed * dt;

  if (state.altitude >= FLIGHT.highBand) state.stamina -= STAMINA.highDrain * dt;
  else if (state.altitude <= FLIGHT.lowBand) state.stamina += STAMINA.lowRegen * dt;
  if (dashing) state.stamina -= STAMINA.dashDrain * dt;
  state.stamina = clamp(state.stamina, 0, STAMINA.max);
  if (state.stamina <= 0) { state.altitude = Math.max(FLIGHT.floor, state.altitude - 26 * dt); }

  state.rippleTimer -= dt;
  if (state.altitude <= FLIGHT.lowBand && state.rippleTimer <= 0) {
    state.ripples.push({ x: state.x, z: state.z - 6, age: 0 });
    state.rippleTimer = 0.16;
  }
  for (const ripple of state.ripples) ripple.age += dt;
  state.ripples = state.ripples.filter((r) => r.age < 1.4);

  const flower = nextFlower(state);
  if (flower && Math.abs(state.z - flower.z) < 16) {
    const dx = state.x - flower.x, da = state.altitude - flower.altitude;
    if (dx * dx + da * da < flower.radius * flower.radius) {
      flower.done = true; state.flowerIndex += 1;
      state.score += SCORE.flower;
      say(state, "Lotus " + (flower.index + 1) + " pollinated! +" + SCORE.flower);
      if (state.flowerIndex >= 5) finishPatrol(state);
    }
  }
  if (flower && state.z > flower.z + 130 && !flower.done) {
    flower.missed = true; state.flowerIndex += 1;
    say(state, "Lotus " + (flower.index + 1) + " missed — the next one glows ahead");
    if (state.flowerIndex >= 5) finishPatrol(state);
  }

  for (const drop of state.course.dew) {
    if (drop.taken || Math.abs(drop.z - state.z) > 14) continue;
    if (Math.abs(drop.x - state.x) < 7 && Math.abs(drop.altitude - state.altitude) < 13) {
      drop.taken = true; state.dewCount += 1; state.score += SCORE.dew;
      state.stamina = clamp(state.stamina + STAMINA.dewRefill, 0, STAMINA.max);
    }
  }

  for (const frog of state.course.frogs) {
    const dz = frog.z - state.z;
    frog.cooldown -= dt;
    if (frog.tongue > 0) frog.tongue -= dt * 3.2;
    if (dz > 30 && dz < 190 && state.altitude <= FLIGHT.lowBand && frog.cooldown <= 0) {
      frog.telegraph += dt;
      if (frog.telegraph > 0.75) {
        frog.telegraph = 0; frog.tongue = 1; frog.cooldown = 2.4;
        if (Math.abs(frog.x - state.x) < 17 && dz < 150) takeHit(state, "tongue");
      }
    } else frog.telegraph = Math.max(0, frog.telegraph - dt * 2);
  }

  for (const web of state.course.webs) {
    if (web.torn || Math.abs(web.z - state.z) > 12) continue;
    const dx = state.x - web.x, da = state.altitude - web.altitude;
    if (dx * dx + da * da < web.radius * web.radius) {
      web.torn = true; state.speed = FLIGHT.minSpeed;
      takeHit(state, "web");
    }
  }

  if (state.z >= COURSE.length && !state.finished) finishPatrol(state);
}

export function finishPatrol(state) {
  if (state.finished) return;
  state.finished = true; state.mode = "done";
  const pollinated = state.course.flowers.filter((f) => f.done).length;
  state.finalScore = state.score
    + Math.round(state.stamina) * SCORE.staminaPoint
    + (state.hits === 0 ? SCORE.cleanBonus : 0);
  say(state, pollinated + " of 5 lotus flowers pollinated");
}

export function patrolSummary(state) {
  return {
    flowers: state.course.flowers.filter((f) => f.done).length,
    dew: state.dewCount, hits: state.hits, seconds: Math.round(state.elapsed),
    stamina: Math.round(state.stamina), score: state.finished ? state.finalScore : state.score,
  };
}
