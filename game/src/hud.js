// Kestrel Bay Mail Run — HUD: text readouts, compass strip, lit dials
// (artificial horizon, airspeed, altimeter) drawn on canvas each frame.
import { WORLD, headingDeg, compassLabel, fmtTime, clamp } from './config.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.els = {
      score: $('score'), rings: $('rings'), mail: $('mail'), objective: $('objective'),
      clock: $('clock'), nextRing: $('next-ring'), speed: $('speed'),
      thrPct: $('thr-pct'), thrBar: $('thr-bar'), fuelPct: $('fuel-pct'), fuelBar: $('fuel-bar'),
      alt: $('alt'), vspeed: $('vspeed'), heading: $('heading'),
      strip: $('compass-strip'), msg: $('msg'), toast: $('toast'), status: $('status'),
      horizon: $('dial-horizon'), speedDial: $('dial-speed'), altDial: $('dial-alt'),
    };
    this.toastTimer = 0;
  }
  setMessage(html) { this.els.msg.innerHTML = html || ''; }
  toast(text, ms = 2600) {
    this.els.toast.textContent = text;
    this.els.toast.style.display = 'block';
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.els.toast.style.display = 'none'; }, ms);
  }
  update(s) {
    // s: {score, ringsTaken, ringTotal, time, speedMs, throttle, fuel,
    //     altM, vspeedMs, headingDeg, pitch, roll, nextRingDist, nextRingIndex,
    //     landedAtDest, state}
    this.els.score.textContent = s.score;
    this.els.rings.textContent = `${s.ringsTaken} / ${s.ringTotal}`;
    this.els.mail.textContent = Math.max(0, s.ringTotal - s.ringsTaken);
    this.els.clock.textContent = fmtTime(s.time);
    const kt = Math.round(s.speedMs * 1.94384);
    this.els.speed.textContent = kt;
    this.els.thrPct.textContent = Math.round(s.throttle * 100) + '%';
    this.els.thrBar.style.width = (s.throttle * 100).toFixed(0) + '%';
    this.els.fuelPct.textContent = Math.round(s.fuel * 100) + '%';
    this.els.fuelBar.style.width = (s.fuel * 100).toFixed(0) + '%';
    this.els.fuelBar.style.background = s.fuel < 0.25
      ? 'linear-gradient(90deg,#ff5c5c,#ff9d5c)' : 'linear-gradient(90deg,#ff9d5c,#ffd75e)';
    this.els.alt.textContent = Math.max(0, Math.round(s.altM * 3.28084));
    const vs = Math.round(s.vspeedMs * 196.85);
    this.els.vspeed.textContent = (vs >= 0 ? '+' : '') + vs;
    const hd = Math.round(s.headingDeg) % 360;
    this.els.heading.textContent = String(hd).padStart(3, '0') + '° ' + compassLabel(s.headingDeg);
    this.els.nextRing.textContent = s.ringsTaken >= s.ringTotal
      ? 'ALL RINGS — LAND AT LIGHTHOUSE STRIP'
      : `RING ${s.nextRingIndex + 1} · ${Math.round(s.nextRingDist)} m`;
    this.els.objective.textContent = s.ringsTaken >= s.ringTotal
      ? 'Final: land gently on the Lighthouse Strip runway'
      : 'Next: fly through the gold ring →';
    this.drawCompass(s.headingDeg);
    this.drawHorizon(s.pitch, s.roll);
    this.drawGauge(this.els.speedDial, kt, 180, 'KT', '#7dffd4');
    this.drawGauge(this.els.altDial, Math.max(0, Math.round(s.altM * 3.28084)), 6000, 'FT', '#ffd75e');
    this.els.status.textContent =
      `Score ${s.score}, ${s.ringsTaken} of ${s.ringTotal} rings, ` +
      `altitude ${Math.round(s.altM * 3.28084)} feet, speed ${kt} knots, heading ${hd} degrees.`;
  }
  drawCompass(heading) {
    // A scrolling strip of headings centred on the current one.
    const step = 15, pxPerDeg = 3.4, width = 340;
    let html = '';
    const start = Math.floor((heading - width / 2 / pxPerDeg) / step) * step;
    for (let d = start; d < heading + width / 2 / pxPerDeg + step; d += step) {
      const norm = ((d % 360) + 360) % 360;
      const x = width / 2 + (d - heading) * pxPerDeg;
      const label = norm % 90 === 0 ? `<b>${compassLabel(norm)}</b>` : String(norm).padStart(3, '0');
      html += `<span style="position:absolute;left:${x.toFixed(0)}px;transform:translateX(-50%)">${label}</span>`;
    }
    this.els.strip.innerHTML = html;
  }
  drawHorizon(pitch, roll) {
    const cv = this.els.horizon, g = cv.getContext('2d');
    const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2, R = 82;
    g.clearRect(0, 0, W, H);
    g.save();
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
    g.translate(cx, cy);
    g.rotate(roll);
    const py = clamp(pitch, -0.6, 0.6) * 130;
    g.fillStyle = '#3f8fd0';
    g.fillRect(-R - 10, -R - 10 - py, R * 2 + 20, R + 10 + py);
    g.fillStyle = '#8a6a42';
    g.fillRect(-R - 10, -py, R * 2 + 20, R + 10 + py);
    g.strokeStyle = '#fff'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-R, -py); g.lineTo(R, -py); g.stroke();
    g.restore();
    // Fixed wings marker.
    g.strokeStyle = '#ffd75e'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(cx - 34, cy); g.lineTo(cx - 10, cy); g.moveTo(cx + 10, cy); g.lineTo(cx + 34, cy); g.stroke();
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.stroke();
  }
  drawGauge(cv, value, max, unit, color) {
    const g = cv.getContext('2d');
    const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2, R = 80;
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#0a1420';
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2;
    g.beginPath(); g.arc(cx, cy, R - 4, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i <= 10; i++) {
      const a = (-210 + i * 24) * Math.PI / 180;
      const inner = i % 5 === 0 ? R - 20 : R - 12;
      g.strokeStyle = '#eaf6ff'; g.lineWidth = i % 5 === 0 ? 3 : 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      g.lineTo(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6));
      g.stroke();
    }
    const frac = clamp(value / max, 0, 1);
    const a = (-210 + frac * 240) * Math.PI / 180;
    g.strokeStyle = color; g.lineWidth = 5;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * (R - 22), cy + Math.sin(a) * (R - 22)); g.stroke();
    g.fillStyle = '#eaf6ff';
    g.font = 'bold 30px sans-serif'; g.textAlign = 'center';
    g.fillText(String(Math.round(value)), cx, cy + 34);
    g.font = 'bold 15px sans-serif'; g.fillStyle = color;
    g.fillText(unit, cx, cy + 58);
  }
}
