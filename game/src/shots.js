// Deterministic screenshot poses: real game states, posed for the camera.
import { newPatrol } from "./world.js";

export function shotState(name, seed) {
  const state = newPatrol(seed);
  state.mode = "play";
  if (name === "cover") {
    // Low skim toward lotus 2, frog telegraphing below, dew on the line.
    state.course.flowers[0].done = true;
    state.flowerIndex = 1;
    const flower = state.course.flowers[1];
    state.z = flower.z - 285;
    state.x = flower.x - 17;
    state.altitude = 19;
    state.speed = 41; state.steer = 0.34; state.bank = 0.2;
    state.dewCount = 7; state.score = 1830; state.elapsed = 38;
    state.stamina = 82;
    const frog = state.course.frogs.find((f) => f.z > state.z + 60 && f.z < state.z + 320);
    if (frog) { frog.z = state.z + 150; frog.x = state.x - 30; frog.telegraph = 0.62; }
    state.message = "Lotus 1 pollinated! +1200";
    state.messageTimer = 2;
    state.ripples = [0, 1, 2, 3].map((i) => ({ x: state.x - i * 2, z: state.z - 14 - i * 26, age: i * 0.24 }));
  } else if (name === "high") {
    // High line: webs and the stamina trade, lotus 3 glowing far below.
    state.course.flowers[0].done = true;
    state.course.flowers[1].done = true;
    state.flowerIndex = 2;
    const web = state.course.webs[1];
    state.z = web.z - 300;
    state.x = web.x + 17;
    state.altitude = 79;
    state.speed = 52; state.steer = -0.28; state.bank = -0.17;
    state.dewCount = 13; state.score = 3570; state.elapsed = 74;
    state.stamina = 46;
    state.message = "HIGH drains stamina — webs ahead";
    state.messageTimer = 2;
  } else if (name === "title") {
    state.mode = "title";
    state.z = 180; state.altitude = 24; state.time = 1.2;
  } else if (name === "done") {
    state.course.flowers.forEach((flower) => { flower.done = true; });
    state.flowerIndex = 5;
    state.mode = "done"; state.finished = true;
    state.z = 4700; state.altitude = 30;
    state.dewCount = 21; state.score = 7890; state.elapsed = 132;
    state.stamina = 58; state.hits = 0;
    state.finalScore = 7890 + 58 * 12 + 1500;
  }
  state.time = Math.max(state.time, 2.35);
  return state;
}

export const SHOT_NAMES = ["cover", "high", "title", "done"];
