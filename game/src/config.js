// Kestrel Bay Mail Run — shared constants, seeded random, terrain height.
// One seeded world so every run (and every screenshot) sees the same bay.

export const WORLD = {
  size: 4200,          // terrain spans -2100..2100 m on x and z
  seaLevel: 0,
  seed: 20261126,
  maxSpeed: 82,        // m/s at full throttle (~160 kt)
  cruiseSpeed: 46,
  stallSpeed: 19,      // below this the wing stops flying
  fuelBurn: 0.0016,    // fraction per second at full throttle
  ringRadius: 26,
  ringCount: 8,
};

// Deterministic 32-bit hash -> [0,1), then a smooth value-noise field.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iz, seed) {
  let h = (ix * 374761393 + iz * 668265263 + seed * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967296);
}

function smooth(t) { return t * t * (3 - 2 * t); }

function valueNoise(x, z, seed) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = smooth(x - ix), fz = smooth(z - iz);
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

// Fractal height of the land. The bay opens to the sea on the east (+x);
// the west rises to Mount Kestrel; a river valley runs north-south.
export function terrainHeight(x, z) {
  const s = WORLD.seed;
  const coast = clamp((x - 300) / 900, 0, 1); // 0 inland, 1 far out at sea
  let h = 0;
  h += 34 * valueNoise(x * 0.0016 + 7.3, z * 0.0016 + 2.1, s);
  h += 16 * valueNoise(x * 0.004 + 1.7, z * 0.004 + 8.4, s + 11);
  h += 6 * valueNoise(x * 0.011 + 4.2, z * 0.011 + 5.9, s + 23);
  // Western mountain massif.
  const dx = x + 1500, dz = z + 500;
  const dm = Math.sqrt(dx * dx + dz * dz);
  h += 330 * Math.exp(-(dm * dm) / (2 * 620 * 620));
  h += 90 * Math.exp(-(dm * dm) / (2 * 300 * 300));
  // River valley: a low channel snaking north-south near x = -350.
  const riverX = -350 + 260 * Math.sin(z * 0.0009) + 90 * Math.sin(z * 0.0027 + 1.3);
  const dr = Math.abs(x - riverX);
  h -= 26 * Math.exp(-(dr * dr) / (2 * 130 * 130));
  // Sink the seabed east of the coast.
  h = h * (1 - coast) - 24 * coast;
  // Flatten the two airfields last, so the coastal strip stays dry land.
  h = flattenPad(h, x, z, -1050, 350, 260, 6);   // Kestrel Field (home)
  h = flattenPad(h, x, z, 1250, -1050, 220, 5);  // Lighthouse Strip
  return h;
}

function flattenPad(h, x, z, cx, cz, r, target) {
  const d = Math.sqrt((x - cx) * (x - cx) + (z - cz) * (z - cz));
  const t = Math.max(0, Math.min(1, (r - d) / 120));
  return h * (1 - t) + target * t;
}

// Runway definitions: centre, heading (deg, 0 = north/-z), length, width.
export const RUNWAYS = [
  { name: 'KESTREL FIELD', id: 'home', x: -1050, z: 350, heading: 90, length: 620, width: 46, alt: 6 },
  { name: 'LIGHTHOUSE STRIP', id: 'dest', x: 1250, z: -1050, heading: 200, length: 520, width: 40, alt: 5 },
];

// Ring course: over the river, around the mountain shoulder, past the
// town and the lighthouse, ending on final for the Lighthouse Strip.
export const RINGS = [
  { x: -760, y: 120, z: 260 },
  { x: -560, y: 150, z: -120 },
  { x: -420, y: 210, z: -560 },
  { x: -700, y: 330, z: -950 },
  { x: -1050, y: 300, z: -1150 },
  { x: -250, y: 180, z: -1250 },
  { x: 480, y: 140, z: -1180 },
  { x: 980, y: 90, z: -1120 },
];

export const TOWN = { x: 620, z: 420, count: 46 };
export const LIGHTHOUSE = { x: 1560, z: -620 };
export const MOUNTAIN = { x: -1500, z: -500 };

export function headingDeg(vx, vz) {
  // 0 = north (-z), 90 = east (+x).
  let d = (Math.atan2(vx, -vz) * 180) / Math.PI;
  if (d < 0) d += 360;
  return d;
}

export function compassLabel(deg) {
  const names = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return names[Math.round(deg / 22.5) % 16];
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
