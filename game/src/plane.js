// Kestrel Bay Mail Run — the mail plane: procedural model, cockpit
// dashboard, and the arcade flight model.
import * as THREE from 'three';
import { WORLD, RUNWAYS, clamp, lerp } from './config.js';

export function buildPlane() {
  const plane = new THREE.Group();
  const red = new THREE.MeshLambertMaterial({ color: 0xc23b2e });
  const cream = new THREE.MeshLambertMaterial({ color: 0xf2e8d5 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x2b2f36 });
  const glass = new THREE.MeshLambertMaterial({ color: 0x9fd4ef });

  // Fuselage: a tapered body from nose to tail.
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.9, 9.5, 12), cream);
  body.rotation.x = Math.PI / 2;
  plane.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.2, 12), red);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -5.8;
  plane.add(nose);
  // Mail stripe along the fuselage.
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.53, 1.53, 5.4, 12, 1, true, 0, Math.PI), red);
  stripe.rotation.x = Math.PI / 2;
  stripe.rotation.z = Math.PI / 2;
  stripe.position.z = -1.2;
  plane.add(stripe);
  // Cockpit windows.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.35, 12, 8), glass);
  canopy.scale.set(1, 0.75, 1.6);
  canopy.position.set(0, 1.15, -2.6);
  plane.add(canopy);
  // Main wing (high wing) and struts.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.28, 2.6), red);
  wing.position.set(0, 1.35, -1.4);
  plane.add(wing);
  for (const s of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.4, 6), dark);
    strut.position.set(s * 2.6, 0.35, -1.4);
    strut.rotation.z = s * 0.5;
    plane.add(strut);
  }
  // Tail: horizontal stabiliser + fin, red with cream tips.
  const tailplane = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 1.5), red);
  tailplane.position.set(0, 0.35, 4.6);
  plane.add(tailplane);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.4, 1.9), red);
  fin.position.set(0, 1.2, 4.5);
  plane.add(fin);
  // Propeller: spinner + two blades, spins with throttle.
  const prop = new THREE.Group();
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 10), dark);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.z = -0.6;
  prop.add(spinner);
  for (const s of [0, Math.PI]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 4.6, 0.12), dark);
    blade.rotation.z = s;
    blade.position.z = -0.3;
    prop.add(blade);
  }
  prop.position.z = -6.6;
  plane.add(prop);
  // Fixed landing gear.
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 6), dark);
    leg.position.set(s * 1.1, -1.5, -2.2);
    plane.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(s * 1.1, -2.3, -2.2);
    plane.add(wheel);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.3, 10), dark);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, -1.15, 4.4);
  plane.add(tailWheel);
  // Navigation lights: red left, green right, white tail.
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  navL.position.set(-6.75, 1.35, -1.4);
  plane.add(navL);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0x2aff5a }));
  navR.position.set(6.75, 1.35, -1.4);
  plane.add(navR);

  // Cockpit dashboard: a dark panel with six glowing dial faces, seen in
  // cockpit view (camera C). Dials are canvas textures, lit emissive.
  const dash = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.5, 0.5),
    new THREE.MeshLambertMaterial({ color: 0x1a2027 }));
  panel.position.set(0, 0.1, 0);
  dash.add(panel);
  const dialTex = makeDialTexture();
  for (let i = 0; i < 6; i++) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20),
      new THREE.MeshBasicMaterial({ map: dialTex }));
    face.position.set(-1.25 + (i % 3) * 1.25, 0.35 - Math.floor(i / 3) * 0.7, 0.26);
    dash.add(face);
  }
  dash.position.set(0, 0.35, -4.6);
  plane.add(dash);

  plane.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return { group: plane, prop, dash };
}

function makeDialTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#0a1420';
  g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#7dffd4'; g.lineWidth = 3;
  g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#eaf6ff'; g.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20);
    g.lineTo(32 + Math.cos(a) * 25, 32 + Math.sin(a) * 25);
    g.stroke();
  }
  g.strokeStyle = '#ffd75e'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(32, 32); g.lineTo(32 + 14, 32 - 16); g.stroke();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---- Flight model -------------------------------------------------------
export class Flight {
  constructor() {
    this.reset();
  }
  reset() {
    const rw = RUNWAYS[0];
    this.x = rw.x; this.z = rw.z;
    this.y = rw.alt + 2.9; // resting on the gear
    this.yaw = (rw.heading * Math.PI) / 180; // heading, rad (0 = north)
    this.pitch = 0; this.roll = 0;
    this.speed = 0;
    this.throttle = 0;
    this.vspeed = 0;
    this.fuel = 1;
    this.onGround = true;
    this.crashed = false;
    this.landed = false;
  }
  forward() {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    return {
      x: Math.sin(this.yaw) * cp,
      y: sp,
      z: -Math.cos(this.yaw) * cp,
    };
  }
  // dt seconds; input: {pitch, roll, yaw, throttle} in -1..1 (throttle is a delta).
  step(dt, input, groundY) {
    if (this.crashed) return;
    this.throttle = clamp(this.throttle + input.throttle * dt * 0.55, 0, 1);
    const targetSpeed = this.throttle * WORLD.maxSpeed;
    // Engine pulls speed toward target; drag grows with speed.
    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * 0.55);
    this.speed -= this.speed * this.speed * 0.00004 * dt * 60 * 0.016;
    // Roll banks the plane; bank turns the heading.
    this.roll = clamp(this.roll + input.roll * dt * 1.7, -1.1, 1.1);
    this.roll *= Math.pow(0.25, dt); // recentres when no input
    const turnRate = -this.roll * 0.85 * clamp(this.speed / WORLD.cruiseSpeed, 0.25, 1.4);
    this.yaw += turnRate * dt;
    this.yaw += input.yaw * dt * 0.35 * clamp(this.speed / 30, 0, 1);
    // Pitch: elevator authority grows with airspeed.
    const authority = clamp((this.speed - 8) / 30, 0, 1);
    this.pitch = clamp(this.pitch + input.pitch * dt * 0.9 * authority, -0.55, 0.6);
    this.pitch *= Math.pow(0.55, dt);
    // Lift: climbing costs speed, sinking gains a little; below stall the
    // wing gives up and the plane sinks — but only once it is actually
    // airborne (on the ground the gear holds it up).
    const f = this.forward();
    const clearanceBefore = this.y - groundY;
    let vy = this.onGround ? 0 : f.y * this.speed;
    if (this.speed < WORLD.stallSpeed && !this.onGround && clearanceBefore > 4) {
      vy -= (WORLD.stallSpeed - this.speed) * 0.45;
    }
    const prevY = this.y;
    this.x += f.x * this.speed * dt;
    this.z += f.z * this.speed * dt;
    this.y += vy * dt;
    this.vspeed = (this.y - prevY) / Math.max(dt, 1e-4);
    // Fuel.
    this.fuel = Math.max(0, this.fuel - WORLD.fuelBurn * (0.25 + this.throttle) * dt);
    if (this.fuel <= 0) this.throttle = Math.max(0, this.throttle - dt * 0.2);
    // Ground contact: resting height is gear height (2.9 m above the surface).
    // A small epsilon keeps the plane settled instead of hovering on the edge.
    const clearance = this.y - groundY;
    if (clearance <= 2.95) {
      this.y = groundY + 2.9;
      if (!this.onGround) {
        // Touchdown: gentle + slow = landing, anything else = crash.
        if (Math.abs(this.vspeed) < 6 && this.speed < 34) {
          this.onGround = true;
          this.landed = true;
          this.speed *= 0.94;
        } else {
          this.crashed = true;
        }
      }
      if (this.onGround) {
        this.vspeed = 0;
        this.speed = Math.max(0, this.speed - 10 * dt); // rolling friction
        // Takeoff needs speed AND a real rotation: pull the nose up.
        if (this.speed > WORLD.stallSpeed * 1.05 && this.pitch > 0.12) {
          this.onGround = false;
        }
      }
    } else {
      this.onGround = false;
    }
    // World edge: turn back gently.
    const r = Math.hypot(this.x, this.z);
    if (r > 2300) {
      const back = Math.atan2(-this.x, this.z);
      let d = back - this.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.yaw += clamp(d, -1, 1) * dt * 0.4;
    }
  }
  applyTo(group, prop, dt, time) {
    group.position.set(this.x, this.y, this.z);
    group.rotation.set(0, 0, 0);
    group.rotateY(-this.yaw); // compass heading: -z model, yaw clockwise from north
    group.rotateX(this.pitch); // nose faces -z: +pitch about X lifts the nose
    group.rotateZ(this.roll);
    prop.rotation.z += dt * (4 + this.throttle * 60);
    // Gentle idle bob on the ground.
    if (this.onGround && this.speed < 1) {
      group.position.y += Math.sin(time * 2.2) * 0.05;
    }
  }
}

export function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
