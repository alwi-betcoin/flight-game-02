// Small seeded generator so every patrol of the pond is reproducible.
export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}
export function range(random, low, high) { return low + random() * (high - low); }
export function pick(random, items) { return items[Math.floor(random() * items.length) % items.length]; }
export function shuffled(random, items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
  }
  return copy;
}
