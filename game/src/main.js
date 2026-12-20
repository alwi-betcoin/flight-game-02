// LILY DASH boot and game loop: title, patrol, pause and results.
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { newPatrol, updatePatrol } from "./world.js";
import { drawScene } from "./render.js";
import { shotState } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get("seed") || 7) || 7;
const shot = params.get("shot");

let state = shot ? shotState(shot, seed) : newPatrol(seed);
const input = createInput(canvas);
const audio = createAudio();
let lastScore = 0, lastDew = 0, lastFlowers = 0, lastHits = 0;

function startPatrol() {
  state = newPatrol(seed + Math.floor(Math.random() * 1000));
  state.mode = "play";
  lastScore = 0; lastDew = 0; lastFlowers = 0; lastHits = 0;
  audio.unlock();
}

function reactToEvents() {
  const flowers = state.course.flowers.filter((f) => f.done).length;
  if (state.dewCount > lastDew) audio.dew();
  if (flowers > lastFlowers) audio.flower();
  if (state.hits > lastHits) audio.hit();
  if (state.finished && lastScore !== -1) { audio.fanfare(); lastScore = -1; }
  lastDew = state.dewCount; lastFlowers = flowers; lastHits = state.hits;
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  if (!shot) {
    if (state.mode === "title" && input.anyStart()) startPatrol();
    else if (state.mode === "done" && (input.consume("Enter") || input.consume("Pointer"))) startPatrol();
    else if (input.consume("KeyP")) {
      if (state.mode === "play") state.mode = "paused";
      else if (state.mode === "paused") state.mode = "play";
    }
    if (state.mode === "paused") state.time += dt;
    else updatePatrol(state, input, dt);
    reactToEvents();
    audio.setFlight(state.speed, state.altitude, state.mode === "play");
  }
  drawScene(ctx, state);
  if (!shot) requestAnimationFrame(frame);
}

if (shot) {
  // One still frame, posed: screenshots are renders of this same code.
  drawScene(ctx, state);
  document.title = "LILY DASH shot " + shot;
} else {
  requestAnimationFrame(frame);
}

// Exposed for local play-testing in the console.
window.lilyDash = { get state() { return state; }, startPatrol };
