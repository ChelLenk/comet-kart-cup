// The Comet Kart Cup circuit: a closed pseudo-3D loop built from road segments.
// Each segment carries its curve, height, roadside sprites, item boxes, coins
// and boost pads, so rendering and gameplay read the same data.
export const SEG_LEN = 200;
export const RUMBLE = 3;
export const ROAD_WIDTH = 2200;
export const LANES = 3;

const COLORS = {
  light: { road: '#5b5470', grass: '#2e9e6b', rumble: '#ff4d7e', lane: '#f5f0ff' },
  dark:  { road: '#524b66', grass: '#27875c', rumble: '#f5f0ff', lane: null },
  start: { road: '#3d3752', grass: '#2e9e6b', rumble: '#ffd23f', lane: null },
  boost: { road: '#2b6f8e', grass: '#2e9e6b', rumble: '#37e0ff', lane: '#bffcff' },
};

function lastY(segments) { return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y; }
function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    p1: { world: { x: 0, y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    curve, sprites: [], boxes: [], coins: [], boost: false, fog: 0, clip: 0, looped: false,
    color: Math.floor(n / RUMBLE) % 2 ? COLORS.dark : COLORS.light,
  });
}
const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments), endY = startY + y * SEG_LEN, total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}
const addStraight = (s, n = 25) => addRoad(s, n, n, n, 0, 0);
const addCurve = (s, n = 25, curve = 2, y = 0) => addRoad(s, n, n, n, curve, y);
const addHill = (s, n = 25, y = 20) => addRoad(s, n, n, n, 0, y);
const addSCurves = (s) => {
  addRoad(s, 25, 25, 25, -2, 10); addRoad(s, 25, 25, 25, 3, -6);
  addRoad(s, 25, 25, 25, 2, 14); addRoad(s, 25, 25, 25, -3, -10);
};

const SCENERY = ['pine', 'crystal', 'lamp', 'rock', 'shroom', 'pine', 'banner', 'crystal'];
function decorate(segments) {
  const N = segments.length;
  for (let i = 0; i < N; i++) {
    const seg = segments[i];
    // Roadside scenery, alternating sides, denser near the start grandstand.
    if (i % 4 === 0) seg.sprites.push({ type: SCENERY[(i / 4 | 0) % SCENERY.length], offset: -2.4 - ((i * 37) % 10) / 6 });
    if (i % 4 === 2) seg.sprites.push({ type: SCENERY[(i / 4 | 0) % SCENERY.length], offset: 2.4 + ((i * 53) % 10) / 6 });
    if (i % 55 === 20) seg.sprites.push({ type: 'balloon', offset: (i % 110 === 20 ? -4.2 : 4.2) });
    if (i < 14 || i > N - 8) seg.sprites.push({ type: 'stand', offset: i % 2 ? 3.4 : -3.4 });
    // Item box rows: five floating boxes across the road, again and again.
    if (i % 62 === 30) for (const lane of [-0.72, -0.36, 0, 0.36, 0.72]) seg.boxes.push({ offset: lane, taken: 0 });
    // Coin arcs on the racing line.
    if (i % 62 >= 44 && i % 62 < 50) seg.coins.push({ offset: Math.sin(i * 0.9) * 0.55, taken: false });
    // Boost pads on two straights.
    if ((i % 62 >= 8 && i % 62 < 11)) { seg.boost = true; seg.color = COLORS.boost; }
  }
  // Start/finish gantry + checker band.
  segments[2].sprites.push({ type: 'gantry', offset: 0 });
  for (let i = 0; i < RUMBLE; i++) segments[i].color = COLORS.start;
}

export function buildTrack() {
  const segments = [];
  addStraight(segments, 30);            // start straight past the grandstands
  addCurve(segments, 30, 2, 12);        // Sunset Sweep, climbing right
  addSCurves(segments);                 // Crystal Esses
  addHill(segments, 28, 34);            // Comet Crest
  addCurve(segments, 32, -4, -18);      // Moonpeel Hairpin, dropping left
  addStraight(segments, 22);
  addCurve(segments, 26, 3, 8);
  addHill(segments, 24, -26);           // the plunge
  addSCurves(segments);
  addCurve(segments, 30, -2, 6);
  addStraight(segments, 26);            // home straight
  // Close the loop back to height zero.
  const dy = -lastY(segments) / SEG_LEN;
  addRoad(segments, 20, 20, 20, 1, dy);
  decorate(segments);
  return { segments, length: segments.length * SEG_LEN, count: segments.length };
}

export const TRACK_SECTIONS = [
  'Sunset Sweep', 'Crystal Esses', 'Comet Crest', 'Moonpeel Hairpin',
  'Balloon Straight', 'The Plunge', 'Home Straight',
];
export function sectionName(progress) {
  return TRACK_SECTIONS[Math.min(TRACK_SECTIONS.length - 1, Math.floor(progress * TRACK_SECTIONS.length))];
}
