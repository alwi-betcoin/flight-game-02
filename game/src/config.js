// LILY DASH tuning: one place for the pond, the dragonfly and the scoring.
export const VIEW = { width: 1280, height: 800, horizon: 318 };
export const COURSE = { length: 5200, halfWidth: 46, startZ: 0 };
export const FLIGHT = {
  cruiseSpeed: 34, minSpeed: 17, maxSpeed: 58, dashSpeed: 76,
  steerRate: 30, bankLimit: 0.62, climbRate: 46, sinkRate: 30,
  lowBand: 34, highBand: 64, ceiling: 100, floor: 4,
};
export const STAMINA = { max: 100, highDrain: 7.5, dashDrain: 16, lowRegen: 9, dewRefill: 7 };
export const SCORE = { flower: 1200, dew: 90, cleanBonus: 1500, staminaPoint: 12, hitPenalty: 350 };
export const PALETTE = {
  dawnTop: "#7fe7d2", dawnMid: "#c9f7df", dawnGlow: "#fff3c4",
  waterNear: "#0a6b5c", waterFar: "#37b99a", deepWater: "#06483f",
  pad: "#1d9e6b", padDark: "#0f6e4c", lotus: "#ff7fb4", lotusDeep: "#e94f92",
  reed: "#0d7a52", frog: "#57b93c", gold: "#ffd75e", ink: "#06302a",
};
export const FLOWER_NAMES = ["Dawn", "Pearl", "Coral", "Opal", "Sunrise"];
export function clamp(value, low, high) { return Math.max(low, Math.min(high, value)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function altitudeBand(altitude) {
  if (altitude <= FLIGHT.lowBand) return "LOW";
  if (altitude >= FLIGHT.highBand) return "HIGH";
  return "MID";
}
export function headingDegrees(steer) { return Math.round((steer * 38 + 360) % 360); }
export function formatClock(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return m + ":" + String(s).padStart(2, "0");
}
