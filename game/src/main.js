// Kestrel Bay Mail Run — bootstrap, game states, cameras, scoring.
// The mail run: take off from Kestrel Field, fly the gold rings over the
// river, the mountain shoulder and the lighthouse, then land gently on the
// Lighthouse Strip. Original game, built for the make.fun flight bounty.
import * as THREE from 'three';
import { WORLD, RUNWAYS, RINGS, terrainHeight, headingDeg, clamp, lerp } from './config.js';
import { buildWorld, ringColorState } from './world.js';
import { buildPlane, Flight, lerpAngle } from './plane.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Hud } from './hud.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // start | play | ring | end (for screenshots)

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 12000);
const world = buildWorld(scene);
const plane = buildPlane();
scene.add(plane.group);
const flight = new Flight();
const input = new Input(canvas);
const sound = new Sound();
const hud = new Hud();

// Beacon pillar over the next ring so the course is always findable.
const beacon = new THREE.Mesh(
  new THREE.CylinderGeometry(3, 3, 170, 10, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xffd75e, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
);
scene.add(beacon);

const state = {
  mode: 'title', // title | flying | paused | crashed | complete
  score: 0,
  ringsTaken: 0,
  time: 0,
  started: false,
  cameraMode: 'chase', // chase | cockpit
  camPos: new THREE.Vector3(-1050, 40, 420),
  camYaw: 0,
  landedAt: null,
  endReason: '',
};

function nextRing() {
  return state.ringsTaken < RINGS.length ? world.rings[state.ringsTaken] : null;
}

function refreshRings() {
  world.rings.forEach((r, i) => ringColorState(r, i === state.ringsTaken));
  const n = nextRing();
  if (n) {
    beacon.visible = true;
    beacon.position.set(n.x, n.y + 85, n.z);
  } else beacon.visible = false;
}

function runwayUnder(x, z) {
  for (const rw of RUNWAYS) {
    const dx = x - rw.x, dz = z - rw.z;
    const h = (rw.heading * Math.PI) / 180;
    // Rotate into runway frame: along = length axis, across = width axis.
    const along = dx * Math.sin(h) + dz * -Math.cos(h);
    const across = dx * Math.cos(h) + dz * Math.sin(h);
    if (Math.abs(along) < rw.length / 2 + 30 && Math.abs(across) < rw.width / 2 + 12) return rw;
  }
  return null;
}

function showOverlay(html) {
  document.getElementById('overlay-card').innerHTML = html;
  document.getElementById('overlay').style.display = 'flex';
}
function hideOverlay() {
  document.getElementById('overlay').style.display = 'none';
}

const TITLE_HTML = `
  <h1>KESTREL BAY MAIL RUN</h1>
  <h2>Fly the mail plane · 8 gold rings · land at the Lighthouse Strip</h2>
  <p>Morning over Kestrel Bay: a coastal town, a river valley, Mount Kestrel and the
  old lighthouse. Warm the engine on the runway at Kestrel Field, take off, thread
  every gold ring, then put her down gently on the Lighthouse Strip. Hard landings
  and mountains both end the run — mind your fuel.</p>
  <div class="keys">
    <b>W / S</b> throttle &nbsp;·&nbsp; <b>↑ / ↓</b> pitch &nbsp;·&nbsp; <b>← / →</b> or <b>A / D</b> bank &amp; turn<br>
    <b>Q / E</b> rudder &nbsp;·&nbsp; <b>drag mouse</b> steer &nbsp;·&nbsp; <b>C</b> chase / cockpit view<br>
    <b>P</b> pause &nbsp;·&nbsp; <b>R</b> restart &nbsp;·&nbsp; <b>M</b> sound on / off
  </div>
  <button id="start-btn">START THE MAIL RUN</button>
  <div class="tiny">A complete original flight game · runs offline in this browser · no network requests</div>`;

function startGame() {
  sound.ensure();
  resetRun();
  state.mode = 'flying';
  hideOverlay();
  hud.toast('Mail run started — throttle up (W) and lift off!');
}

function resetRun() {
  flight.reset();
  state.score = 0;
  state.ringsTaken = 0;
  state.time = 0;
  state.started = false;
  state.landedAt = null;
  state.endReason = '';
  world.rings.forEach((r) => { r.taken = false; });
  refreshRings();
  hud.setMessage('');
}

function endRun(kind, title, detail) {
  state.mode = kind;
  state.endReason = title;
  const scoreHtml = `<p style="font-size:22px">SCORE <b style="color:#ffd75e">${state.score}</b> · RINGS ${state.ringsTaken} / ${RINGS.length} · TIME ${Math.floor(state.time)}s</p>`;
  if (kind === 'complete') {
    sound.win();
    showOverlay(`<h1>MAIL DELIVERED!</h1><h2>${title}</h2><p>${detail}</p>${scoreHtml}
      <button id="again-btn">FLY AGAIN</button>
      <div class="tiny">All 8 sacks delivered to the Lighthouse Strip. The town eats tonight.</div>`);
  } else {
    sound.crash();
    showOverlay(`<h1>RUN OVER</h1><h2>${title}</h2><p>${detail}</p>${scoreHtml}
      <button id="again-btn">TRY AGAIN</button>
      <div class="tiny">Press R any time to restart the run.</div>`);
  }
  const btn = document.getElementById('again-btn');
  if (btn) btn.addEventListener('click', startGame);
}

function onLanding(rw) {
  sound.land();
  state.landedAt = rw.id;
  flight.fuel = 1; // ground crew refuels the plane
  if (rw.id === 'dest' && state.ringsTaken >= RINGS.length) {
    const timeBonus = Math.max(0, 300 - Math.floor(state.time));
    const fuelBonus = 150;
    state.score += 250 + timeBonus + fuelBonus;
    endRun('complete', 'All eight rings, one perfect landing.',
      `You set down on the Lighthouse Strip with the whole mailbag intact. ` +
      `Landing bonus +250, time bonus +${timeBonus}, fuel bonus +${fuelBonus}.`);
    return;
  }
  state.score += 150;
  hud.setMessage(`LANDED — ${rw.name}<br><small>+150 · refuelled · throttle up to take off again</small>`);
  setTimeout(() => { if (state.mode === 'flying') hud.setMessage(''); }, 3200);
  hud.toast(`Landed at ${rw.name} — +150, tank refilled`);
}

function update(dt) {
  if (state.mode !== 'flying') return;
  const axes = input.axes();
  const groundY = terrainHeight(flight.x, flight.z);
  const wasLanded = flight.landed;
  flight.landed = false;
  flight.step(dt, axes, groundY);
  if (flight.throttle > 0.05 && !state.started) state.started = true;
  if (state.started) state.time += dt;

  // Ring collection.
  const n = nextRing();
  if (n && !n.taken) {
    const d = Math.hypot(flight.x - n.x, flight.y - n.y, flight.z - n.z);
    if (d < WORLD.ringRadius * 0.95) {
      n.taken = true;
      state.ringsTaken += 1;
      state.score += 100;
      sound.ring();
      hud.setMessage(`RING ${state.ringsTaken} / ${RINGS.length} — +100`);
      setTimeout(() => { if (state.mode === 'flying') hud.setMessage(''); }, 1600);
      refreshRings();
      if (state.ringsTaken >= RINGS.length) {
        hud.toast('All rings! Now land at the Lighthouse Strip →');
      }
    }
  }

  // Landing / crash.
  if (flight.landed) {
    const rw = runwayUnder(flight.x, flight.z);
    if (rw) onLanding(rw);
    else {
      // Soft touchdown off-runway (field landing): survives, small bonus.
      state.score += 40;
      flight.fuel = 1;
      hud.toast('Field landing +40 — refuelled, take off again');
    }
  }
  if (flight.crashed) {
    const inWater = groundY < WORLD.seaLevel + 1 && flight.y < 4;
    endRun('crashed',
      inWater ? 'Ditched in the bay.' : (flight.y > 200 ? 'Clipped the mountain.' : 'Hard landing — the mail is everywhere.'),
      inWater
        ? 'The plane came down in the water off Kestrel Bay. The sacks float; the plane does not.'
        : 'The airframe gave up before the runway did. Next time: slower, flatter, over the threshold.');
    return;
  }
  if (flight.fuel <= 0 && flight.onGround) {
    flight.fuel = 1;
    hud.toast('Ground crew refuelled the tank');
  }

  sound.update(flight.throttle, clamp(flight.speed / WORLD.maxSpeed, 0, 1), true);
  hud.update(hudState());
}

function hudState() {
  const f = flight.forward();
  const n = nextRing();
  return {
    score: state.score,
    ringsTaken: state.ringsTaken,
    ringTotal: RINGS.length,
    time: state.time,
    speedMs: flight.speed,
    throttle: flight.throttle,
    fuel: flight.fuel,
    altM: Math.max(0, flight.y),
    vspeedMs: flight.vspeed,
    headingDeg: headingDeg(f.x, f.z),
    pitch: flight.pitch,
    roll: flight.roll,
    nextRingDist: n ? Math.hypot(flight.x - n.x, flight.y - n.y, flight.z - n.z) : 0,
    nextRingIndex: state.ringsTaken,
  };
}

function updateCamera(dt) {
  const f = flight.forward();
  if (state.cameraMode === 'cockpit') {
    const px = flight.x, py = flight.y + 1.3, pz = flight.z;
    camera.position.set(px, py, pz);
    camera.lookAt(px + f.x * 40, py + f.y * 40, pz + f.z * 40);
    camera.rotation.z += flight.roll * 0.55;
    return;
  }
  // Chase camera: behind and above, smoothed.
  const back = 17, up = 5.5;
  const tx = flight.x - f.x * back;
  const ty = flight.y - f.y * back + up;
  const tz = flight.z - f.z * back;
  const k = 1 - Math.pow(0.0015, dt);
  state.camPos.x = lerp(state.camPos.x, tx, k);
  state.camPos.y = lerp(state.camPos.y, ty, k);
  state.camPos.z = lerp(state.camPos.z, tz, k);
  camera.position.copy(state.camPos);
  camera.lookAt(flight.x + f.x * 24, flight.y + f.y * 24 + 1, flight.z + f.z * 24);
  camera.rotation.z += flight.roll * 0.22;
}

// ---- Screenshot modes ----------------------------------------------------
function applyShot() {
  if (!SHOT) return;
  hideOverlay();
  resetRun();
  state.mode = 'flying';
  state.started = true;
  if (SHOT === 'start') {
    // On the runway at Kestrel Field, engine running, strip ahead.
    flight.throttle = 0.55;
    flight.speed = 26;
    state.camPos.set(flight.x - 20, flight.y + 7, flight.z + 34);
  } else if (SHOT === 'play') {
    // Mid-course over the river valley, ring 3 ahead, town + bay in view.
    flight.x = -500; flight.y = 180; flight.z = -300;
    flight.yaw = 0.30; // heading ~17 deg, north up the valley toward ring 3
    flight.pitch = 0.02; flight.speed = 52; flight.throttle = 0.75;
    state.ringsTaken = 2;
    world.rings[0].taken = true; world.rings[1].taken = true;
    state.score = 200;
    state.time = 74;
    refreshRings();
    state.camPos.set(-505, 186, -284);
  } else if (SHOT === 'ring') {
    // On final approach to ring 5, gold ring ahead, coast beyond it.
    flight.x = -450; flight.y = 185; flight.z = -1210;
    flight.yaw = 1.374; // heading ~79 deg, straight at ring 5
    flight.pitch = 0.03; flight.speed = 58; flight.throttle = 0.8;
    state.ringsTaken = 4;
    for (let i = 0; i < 4; i++) world.rings[i].taken = true;
    state.score = 400;
    state.time = 148;
    refreshRings();
    state.camPos.set(-467, 190, -1207);
  } else if (SHOT === 'end') {
    // Parked on the Lighthouse Strip after a perfect run.
    const rw = RUNWAYS[1];
    flight.x = rw.x; flight.z = rw.z; flight.y = rw.alt + 2.9;
    flight.yaw = (rw.heading * Math.PI) / 180;
    flight.speed = 0; flight.throttle = 0; flight.onGround = true;
    state.ringsTaken = 8;
    world.rings.forEach((r) => { r.taken = true; });
    state.score = 1240;
    state.time = 231;
    refreshRings();
    state.camPos.set(flight.x - 26, flight.y + 9, flight.z + 40);
    hud.setMessage('MAIL DELIVERED!<br><small>All 8 rings · Lighthouse Strip · +1240</small>');
  }
  // Let the camera settle, then freeze motion for a clean still.
  updateCamera(0.5);
  flight.applyTo(plane.group, plane.prop, 0.016, 0);
  hud.update(hudState());
  if (SHOT === 'end' || SHOT === 'start') {
    // Parked shots: stop the sim so the frame is stable.
    state.mode = 'paused';
  }
}

// ---- Wiring ---------------------------------------------------------------
input.onStart = () => { if (state.mode === 'title') startGame(); };
input.onPause = () => {
  if (state.mode === 'flying') {
    state.mode = 'paused';
    showOverlay(`<h1>PAUSED</h1><h2>The mail can wait a minute.</h2>
      <p>Score ${state.score} · Rings ${state.ringsTaken} / ${RINGS.length}</p>
      <button id="resume-btn">RESUME</button>
      <div class="tiny">P resumes · R restarts</div>`);
    document.getElementById('resume-btn').addEventListener('click', () => {
      state.mode = 'flying'; hideOverlay();
    });
  } else if (state.mode === 'paused' && !SHOT) {
    state.mode = 'flying'; hideOverlay();
  }
};
input.onRestart = () => { if (state.mode !== 'title') startGame(); };
input.onCamera = () => {
  state.cameraMode = state.cameraMode === 'chase' ? 'cockpit' : 'chase';
  hud.toast(state.cameraMode === 'cockpit' ? 'Cockpit view' : 'Chase view');
};
input.onMute = () => { sound.ensure(); hud.toast(sound.toggleMute() ? 'Sound off' : 'Sound on'); };
canvas.addEventListener('pointerdown', () => sound.ensure());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---- Main loop ------------------------------------------------------------
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (state.mode === 'flying') update(dt);
  if (state.mode === 'title') {
    // Establishing shot: high behind the home runway, down the strip
    // toward the bay and the town.
    const t = now / 1000;
    camera.position.set(-1260 + Math.sin(t * 0.04) * 50, 85, 540);
    camera.lookAt(-820, 15, 300);
  } else {
    flight.applyTo(plane.group, plane.prop, dt, now / 1000);
    updateCamera(dt);
  }
  // Clouds drift.
  for (const c of world.clouds) {
    c.position.x += dt * 2.2;
    if (c.position.x > 2100) c.position.x = -2100;
  }
  // Ring pulse on the next ring.
  const n = nextRing();
  if (n && state.mode === 'flying') {
    const s = 1 + Math.sin(now / 280) * 0.05;
    n.mesh.scale.set(s, s, s);
  }
  renderer.render(scene, camera);
}

showOverlay(TITLE_HTML);
document.getElementById('start-btn').addEventListener('click', startGame);
refreshRings();
flight.applyTo(plane.group, plane.prop, 0.016, 0); // pose the plane for the title shot
applyShot();
window.__game = { state, flight, THREE, scene };
requestAnimationFrame(loop);
