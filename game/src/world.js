// Kestrel Bay Mail Run — the world: terrain, sea, river, town, lighthouse,
// runways, rings and clouds. Everything procedural, no loaded assets.
import * as THREE from 'three';
import { WORLD, RUNWAYS, RINGS, TOWN, LIGHTHOUSE, MOUNTAIN, terrainHeight, mulberry32, clamp } from './config.js';

function groundColor(h, x) {
  // Sand near the water, grass on the lowland, rock high up, snow on the peak.
  const c = new THREE.Color();
  if (h < 3) c.setHex(0xd9c28a);
  else if (h < 26) c.setHex(0x5d8a46);
  else if (h < 70) c.setHex(0x4a7a3c);
  else if (h < 150) c.setHex(0x6b7a52);
  else if (h < 240) c.setHex(0x7d7468);
  else c.setHex(0xeef2f5);
  // Slight variation so the ground does not read as flat colour.
  const v = 0.92 + 0.16 * ((Math.sin(x * 0.021) + Math.sin(h * 0.37)) * 0.25 + 0.5);
  c.multiplyScalar(v);
  return c;
}

export function buildWorld(scene) {
  const rng = mulberry32(WORLD.seed);
  const group = new THREE.Group();
  scene.add(group);

  // ---- Sky, sun, fog -------------------------------------------------
  scene.background = new THREE.Color(0x87bfe8);
  scene.fog = new THREE.Fog(0xa8c8e4, 900, 5200);
  const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x5d7a4a, 0.85);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d0, 1.6);
  sun.position.set(900, 1400, 600);
  scene.add(sun);
  const sunBall = new THREE.Mesh(
    new THREE.SphereGeometry(60, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false }),
  );
  sunBall.position.set(2400, 1500, -2600);
  group.add(sunBall);

  // ---- Terrain --------------------------------------------------------
  const SEG = 150, SIZE = WORLD.size;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    const c = groundColor(h, x + z);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  terrain.name = 'terrain';
  group.add(terrain);

  // ---- Sea ------------------------------------------------------------
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(9000, 9000),
    new THREE.MeshLambertMaterial({ color: 0x2e7fb8, transparent: true, opacity: 0.94 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = WORLD.seaLevel + 0.4;
  group.add(sea);

  // ---- River ribbon ----------------------------------------------------
  const riverPts = [];
  for (let z = -2000; z <= 2000; z += 100) {
    const rx = -350 + 260 * Math.sin(z * 0.0009) + 90 * Math.sin(z * 0.0027 + 1.3);
    riverPts.push(new THREE.Vector3(rx, 2.2, z));
  }
  const riverCurve = new THREE.CatmullRomCurve3(riverPts);
  const riverGeo = new THREE.TubeGeometry(riverCurve, 80, 26, 6, false);
  riverGeo.scale(1, 0.12, 1);
  const river = new THREE.Mesh(riverGeo, new THREE.MeshLambertMaterial({ color: 0x3f8fd0 }));
  group.add(river);

  // ---- Coastal town ----------------------------------------------------
  const town = new THREE.Group();
  const roofColors = [0xc4553b, 0xd9822b, 0x7a9cc4, 0x8a6f4d, 0xb03a48];
  const wallColors = [0xf2e6c8, 0xe8d9b0, 0xdfe8ee, 0xf5ead0];
  for (let i = 0; i < TOWN.count; i++) {
    const a = rng() * Math.PI * 2, r = 60 + rng() * 330;
    const x = TOWN.x + Math.cos(a) * r, z = TOWN.z + Math.sin(a) * r * 0.8;
    if (terrainHeight(x, z) < 4) continue;
    const w = 14 + rng() * 18, d = 14 + rng() * 18, h = 10 + rng() * 22;
    const house = new THREE.Group();
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color: wallColors[i % wallColors.length] }),
    );
    walls.position.y = h / 2;
    house.add(walls);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.72, 6 + rng() * 5, 4),
      new THREE.MeshLambertMaterial({ color: roofColors[i % roofColors.length] }),
    );
    roof.position.y = h + 3;
    roof.rotation.y = Math.PI / 4;
    house.add(roof);
    house.position.set(x, terrainHeight(x, z), z);
    house.rotation.y = rng() * Math.PI;
    town.add(house);
  }
  // Town church with a tall spire — the landmark you spot from the air.
  const church = new THREE.Group();
  const nave = new THREE.Mesh(new THREE.BoxGeometry(26, 16, 40),
    new THREE.MeshLambertMaterial({ color: 0xf2e6c8 }));
  nave.position.y = 8;
  church.add(nave);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(7, 30, 4),
    new THREE.MeshLambertMaterial({ color: 0x3b4a5a }));
  spire.position.y = 31;
  spire.rotation.y = Math.PI / 4;
  church.add(spire);
  church.position.set(TOWN.x, terrainHeight(TOWN.x, TOWN.z), TOWN.z);
  town.add(church);
  group.add(town);

  // ---- Lighthouse on the headland --------------------------------------
  const lh = new THREE.Group();
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(7, 9, 46, 12),
    new THREE.MeshLambertMaterial({ color: 0xf5f2e8 }));
  tower.position.y = 23;
  lh.add(tower);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(7.4, 7.4, 8, 12),
    new THREE.MeshLambertMaterial({ color: 0xc0392b }));
  band.position.y = 30;
  lh.add(band);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(4.5, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe9a0 }));
  lamp.position.y = 48;
  lh.add(lamp);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(26, 190, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }));
  beam.rotation.z = Math.PI / 2;
  beam.position.set(95, 48, 0);
  lh.add(beam);
  lh.position.set(LIGHTHOUSE.x, Math.max(terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z), 4), LIGHTHOUSE.z);
  group.add(lh);

  // ---- Mountain peak marker --------------------------------------------
  const peak = new THREE.Mesh(new THREE.ConeGeometry(60, 60, 8),
    new THREE.MeshLambertMaterial({ color: 0xeef2f5 }));
  peak.position.set(MOUNTAIN.x, terrainHeight(MOUNTAIN.x, MOUNTAIN.z) + 18, MOUNTAIN.z);
  group.add(peak);

  // ---- Runways ----------------------------------------------------------
  const runways = [];
  for (const rw of RUNWAYS) {
    const g = new THREE.Group();
    const strip = new THREE.Mesh(new THREE.BoxGeometry(rw.width, 1.2, rw.length),
      new THREE.MeshLambertMaterial({ color: 0x2f3338 }));
    strip.position.y = 0.6;
    g.add(strip);
    // Centreline dashes.
    for (let d = -rw.length / 2 + 30; d < rw.length / 2 - 20; d += 34) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff }));
      dash.position.set(0, 1.35, d);
      g.add(dash);
    }
    // Threshold bars and numbers.
    for (const s of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(rw.width - 8, 0.3, 5),
        new THREE.MeshBasicMaterial({ color: 0xffffff }));
      bar.position.set(0, 1.35, s * (rw.length / 2 - 14));
      g.add(bar);
    }
    // Edge lights.
    for (let d = -rw.length / 2 + 12; d <= rw.length / 2 - 12; d += 52) {
      for (const s of [-1, 1]) {
        const light = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0x7dff9a }));
        light.position.set(s * (rw.width / 2 + 3), 1.6, d);
        g.add(light);
      }
    }
    // Windsock.
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 14, 6),
      new THREE.MeshLambertMaterial({ color: 0xd8d8d8 }));
    pole.position.set(rw.width / 2 + 14, 7, -rw.length / 2 + 40);
    g.add(pole);
    const sock = new THREE.Mesh(new THREE.ConeGeometry(2.2, 9, 8),
      new THREE.MeshLambertMaterial({ color: 0xff7a2b }));
    sock.rotation.z = -Math.PI / 2 - 0.5;
    sock.position.set(rw.width / 2 + 18, 13, -rw.length / 2 + 40);
    g.add(sock);
    // Hangar.
    const hangar = new THREE.Mesh(new THREE.BoxGeometry(34, 14, 26),
      new THREE.MeshLambertMaterial({ color: 0x8a97a3 }));
    hangar.position.set(-rw.width / 2 - 30, 7, 60);
    g.add(hangar);
    const hangarRoof = new THREE.Mesh(new THREE.BoxGeometry(36, 2.5, 28),
      new THREE.MeshLambertMaterial({ color: 0x6a7683 }));
    hangarRoof.position.set(-rw.width / 2 - 30, 15.2, 60);
    hangarRoof.rotation.z = 0.1;
    g.add(hangarRoof);

    g.position.set(rw.x, rw.alt, rw.z);
    g.rotation.y = (rw.heading * Math.PI) / 180;
    group.add(g);
    runways.push({ ...rw, group: g });
  }

  // ---- Rings ------------------------------------------------------------
  const rings = [];
  RINGS.forEach((r, i) => {
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(WORLD.ringRadius, 2.2, 12, 40),
      new THREE.MeshStandardMaterial({
        color: 0xffb400, emissive: 0xaa7700, emissiveIntensity: 0.9,
        metalness: 0.7, roughness: 0.3,
      }),
    );
    torus.position.set(r.x, r.y, r.z);
    // Face the ring along the course direction.
    const next = RINGS[(i + 1) % RINGS.length];
    torus.lookAt(next.x, next.y, next.z);
    const label = new THREE.Mesh(
      new THREE.SphereGeometry(3, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    label.position.set(0, WORLD.ringRadius + 8, 0);
    torus.add(label);
    group.add(torus);
    rings.push({ ...r, mesh: torus, taken: false, index: i });
  });

  // ---- Clouds -----------------------------------------------------------
  const clouds = [];
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0.95 });
  for (let i = 0; i < 26; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(18 + rng() * 26, 10, 8), cloudMat);
      s.position.set(p * 26 - puffs * 12 + rng() * 10, rng() * 8, rng() * 20 - 10);
      s.scale.y = 0.45;
      cloud.add(s);
    }
    cloud.position.set((rng() - 0.5) * 3800, 320 + rng() * 260, (rng() - 0.5) * 3800);
    group.add(cloud);
    clouds.push(cloud);
  }

  return { group, runways, rings, clouds, sunBall };
}

export function ringColorState(ring, isNext) {
  const m = ring.mesh.material;
  if (ring.taken) { m.color.setHex(0x37c978); m.emissive.setHex(0x1d7a44); }
  else if (isNext) { m.color.setHex(0xffb400); m.emissive.setHex(0xcc8800); m.emissiveIntensity = 1.4; }
  else { m.color.setHex(0xffb400); m.emissive.setHex(0xaa7700); m.emissiveIntensity = 0.9; }
}
