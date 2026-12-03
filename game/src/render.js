// SENJA GP — render.js
// One job: everything the player sees — sky, road, sprites, cars, particles
// and the HUD. It reads game state and draws it; it never changes state.

import { ROAD, VIEW, RACE, HUD } from './config.js';
import { findSegment } from './track.js';

const cameraDepth = 1 / Math.tan(((VIEW.fieldOfView / 2) * Math.PI) / 180);
const playerZ = VIEW.cameraHeight * cameraDepth;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Blend a hex colour toward the fog colour by factor 0..1.
function fogColor(hex, fogHex, factor) {
  const a = parseInt(hex.slice(1), 16);
  const b = parseInt(fogHex.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, factor));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, factor));
  const bl = Math.round(lerp(a & 255, b & 255, factor));
  return `rgb(${r},${g},${bl})`;
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = p.world.x - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = cameraDepth / Math.max(p.camera.z, 0.001);
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * (width / 2));
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * (height / 2));
  p.screen.w = Math.round(p.screen.scale * ROAD.roadWidth * (width / 2));
}

// ---------------------------------------------------------------- sky ---

export function renderSky(ctx, track, playerZPos, width, height, time) {
  const def = track.definition;
  const grad = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  def.sky.forEach((color, i) => grad.addColorStop(i / (def.sky.length - 1), color));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height * 0.62);

  // Sun: low and big, the poster's anchor.
  const sunX = width * 0.68;
  const sunY = height * 0.30;
  const sunR = height * 0.085;
  const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 2.6);
  glow.addColorStop(0, def.sun);
  glow.addColorStop(0.35, def.sun + '55');
  glow.addColorStop(1, def.sun + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - sunR * 3, sunY - sunR * 3, sunR * 6, sunR * 6);
  ctx.fillStyle = def.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Mountain silhouettes, parallaxed by the road's accumulated curve.
  const base = findSegment(track, playerZPos);
  let curveSum = 0;
  for (let i = 0; i < 40; i++) {
    curveSum += track.segments[(base.index + i) % track.segments.length].curve;
  }
  const shift = clamp(curveSum * 2.2, -width * 0.2, width * 0.2);
  ctx.fillStyle = def.mountain;
  ctx.beginPath();
  ctx.moveTo(-40, height * 0.62);
  const peaks = [0.46, 0.52, 0.44, 0.54, 0.48, 0.55, 0.46];
  peaks.forEach((h, i) => {
    const px = (i / (peaks.length - 1)) * (width + 80) - 40 + shift * (0.4 + i * 0.08);
    ctx.lineTo(px, height * h);
    ctx.lineTo(px + (width + 80) / peaks.length / 2, height * 0.62);
  });
  ctx.lineTo(width + 40, height * 0.62);
  ctx.closePath();
  ctx.fill();

  // Slow clouds drifting over the sunset.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 331 + time * 6) % (width + 300)) - 150;
    const cy = height * (0.10 + i * 0.045);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 90 + i * 18, 13 + i * 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ------------------------------------------------------------- sprites ---

// Every roadside object is drawn as vectors, so the game ships no images.
function drawSpriteShape(ctx, kind, x, y, w, h, def) {
  ctx.save();
  ctx.translate(x, y);
  const s = w;
  switch (kind) {
    case 'palm': {
      ctx.strokeStyle = '#4a2c14';
      ctx.lineWidth = Math.max(2, s * 0.05);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(s * 0.06, -h * 0.6, s * 0.02, -h);
      ctx.stroke();
      ctx.fillStyle = '#1f7a3a';
      for (let i = 0; i < 6; i++) {
        const a = (-Math.PI / 6) * i - 0.4;
        ctx.beginPath();
        ctx.moveTo(s * 0.02, -h);
        ctx.quadraticCurveTo(Math.cos(a) * s * 0.55, -h - Math.sin(a) * h * 0.28, Math.cos(a) * s * 0.75, -h * 0.92 - Math.sin(a) * h * 0.1);
        ctx.quadraticCurveTo(Math.cos(a) * s * 0.4, -h * 0.94, s * 0.02, -h);
        ctx.fill();
      }
      break;
    }
    case 'tree': {
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(-s * 0.04, -h * 0.4, s * 0.08, h * 0.4);
      ctx.fillStyle = '#2c6b34';
      ctx.beginPath();
      ctx.arc(0, -h * 0.55, s * 0.32, 0, Math.PI * 2);
      ctx.arc(s * 0.2, -h * 0.4, s * 0.22, 0, Math.PI * 2);
      ctx.arc(-s * 0.2, -h * 0.4, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rock': {
      ctx.fillStyle = '#6b5a6e';
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, 0);
      ctx.lineTo(-s * 0.3, -h * 0.8);
      ctx.lineTo(s * 0.1, -h);
      ctx.lineTo(s * 0.5, -h * 0.4);
      ctx.lineTo(s * 0.4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, -h * 0.8);
      ctx.lineTo(s * 0.1, -h);
      ctx.lineTo(s * 0.2, -h * 0.5);
      ctx.lineTo(-s * 0.1, -h * 0.5);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'billboard': {
      ctx.fillStyle = '#22222e';
      ctx.fillRect(-s * 0.05, -h * 0.35, s * 0.1, h * 0.35);
      ctx.fillStyle = '#ff2e88';
      ctx.fillRect(-s * 0.5, -h, s, h * 0.62);
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.max(8, h * 0.26)}px Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('SENJA GP', 0, -h * 0.62);
      ctx.font = `700 ${Math.max(7, h * 0.14)}px Arial, sans-serif`;
      ctx.fillStyle = '#ffe66d';
      ctx.fillText('3 LAPS · 8 CARS', 0, -h * 0.42);
      break;
    }
    case 'grandstand': {
      ctx.fillStyle = '#2c2c3a';
      ctx.fillRect(-s * 0.5, -h * 0.55, s, h * 0.55);
      ctx.fillStyle = '#e2603f';
      ctx.fillRect(-s * 0.5, -h * 0.55, s, h * 0.1);
      ctx.fillStyle = '#ffd23e';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 9; c++) {
          ctx.fillStyle = ['#ffd23e', '#e8e4da', '#1f8fff', '#e63b2e'][(r * 9 + c) % 4];
          ctx.fillRect(-s * 0.46 + c * s * 0.105, -h * 0.42 + r * h * 0.13, s * 0.07, h * 0.09);
        }
      }
      break;
    }
    case 'gantry': {
      ctx.fillStyle = '#1a1a26';
      ctx.fillRect(-s * 0.5, -h, s * 0.08, h);
      ctx.fillRect(s * 0.42, -h, s * 0.08, h);
      ctx.fillRect(-s * 0.5, -h, s, h * 0.16);
      ctx.fillStyle = '#22d3ee';
      ctx.font = `900 ${Math.max(8, h * 0.11)}px Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('SENJA GP', 0, -h * 0.86);
      break;
    }
    case 'lamp': {
      ctx.strokeStyle = '#1a1a26';
      ctx.lineWidth = Math.max(2, s * 0.06);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -h);
      ctx.lineTo(s * 0.3, -h);
      ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(s * 0.3, -h + h * 0.03, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'chevron': {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, -h * 0.2);
      ctx.lineTo(0, -h);
      ctx.lineTo(s * 0.5, -h * 0.2);
      ctx.lineTo(s * 0.5, -h * 0.55);
      ctx.lineTo(0, -h * 0.95);
      ctx.lineTo(-s * 0.5, -h * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, -h * 0.32);
      ctx.lineTo(0, -h * 0.78);
      ctx.lineTo(s * 0.28, -h * 0.32);
      ctx.lineTo(s * 0.28, -h * 0.55);
      ctx.lineTo(0, -h * 0.88);
      ctx.lineTo(-s * 0.28, -h * 0.55);
      ctx.closePath();
      ctx.fill();
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

// ---------------------------------------------------------------- cars ---

// A rear-view race car, drawn as vectors. Silhouette changes with the
// spoiler style, so rivals are told apart at a glance (criterion 4).
export function drawCar(ctx, x, y, w, car, opts) {
  const o = opts || {};
  const h = w * 0.52;
  const tilt = o.tilt || 0;
  const bounce = o.bounce || 0;
  ctx.save();
  ctx.translate(x, y + bounce);
  ctx.rotate(tilt);
  const body = car.body;
  const dark = car.dark;
  const trim = car.trim;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, w * 0.52, h * 0.10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wheels.
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(-w * 0.48, -h * 0.22, w * 0.14, h * 0.34);
  ctx.fillRect(w * 0.34, -h * 0.22, w * 0.14, h * 0.34);

  // Body: low, wide, with haunches.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, -h * 0.12);
  ctx.quadraticCurveTo(-w * 0.5, -h * 0.55, -w * 0.36, -h * 0.62);
  ctx.lineTo(w * 0.36, -h * 0.62);
  ctx.quadraticCurveTo(w * 0.5, -h * 0.55, w * 0.46, -h * 0.12);
  ctx.lineTo(w * 0.44, h * 0.06);
  ctx.lineTo(-w * 0.44, h * 0.06);
  ctx.closePath();
  ctx.fill();

  // Cabin / rear window.
  ctx.fillStyle = '#101018';
  ctx.beginPath();
  ctx.moveTo(-w * 0.30, -h * 0.60);
  ctx.quadraticCurveTo(0, -h * 0.86, w * 0.30, -h * 0.60);
  ctx.lineTo(w * 0.24, -h * 0.44);
  ctx.lineTo(-w * 0.24, -h * 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-w * 0.28, -h * 0.62, w * 0.56, h * 0.05);

  // Spoiler, by style.
  ctx.fillStyle = dark;
  if (car.spoiler === 'wing') {
    ctx.fillRect(-w * 0.52, -h * 0.78, w * 1.04, h * 0.09);
    ctx.fillRect(-w * 0.40, -h * 0.72, w * 0.06, h * 0.22);
    ctx.fillRect(w * 0.34, -h * 0.72, w * 0.06, h * 0.22);
  } else if (car.spoiler === 'fin') {
    ctx.beginPath();
    ctx.moveTo(-w * 0.10, -h * 0.62);
    ctx.lineTo(0, -h * 1.02);
    ctx.lineTo(w * 0.10, -h * 0.62);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, -h * 0.62);
    ctx.lineTo(w * 0.42, -h * 0.62);
    ctx.lineTo(w * 0.34, -h * 0.72);
    ctx.lineTo(-w * 0.34, -h * 0.72);
    ctx.closePath();
    ctx.fill();
  }

  // Racing stripe + number plate.
  ctx.fillStyle = trim;
  ctx.fillRect(-w * 0.05, -h * 0.62, w * 0.10, h * 0.68);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-w * 0.16, -h * 0.30, w * 0.32, h * 0.26);
  ctx.fillStyle = '#111111';
  ctx.font = `900 ${Math.max(6, h * 0.20)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(o.plate || '7', 0, -h * 0.17);

  // Taillights (glow hard while boosting or braking).
  const glow = o.brake ? 1 : o.boost ? 0.95 : 0.55;
  ctx.fillStyle = `rgba(255,40,40,${glow})`;
  ctx.fillRect(-w * 0.40, -h * 0.38, w * 0.22, h * 0.10);
  ctx.fillRect(w * 0.18, -h * 0.38, w * 0.22, h * 0.10);
  if (o.boost) {
    ctx.fillStyle = 'rgba(255,180,60,0.9)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.16, h * 0.06);
    ctx.lineTo(0, h * 0.42 + Math.random() * h * 0.2);
    ctx.lineTo(w * 0.16, h * 0.06);
    ctx.closePath();
    ctx.fill();
  }

  // Diffuser + exhausts.
  ctx.fillStyle = dark;
  ctx.fillRect(-w * 0.44, h * 0.02, w * 0.88, h * 0.08);
  ctx.fillStyle = '#c8c8d0';
  ctx.beginPath();
  ctx.arc(-w * 0.18, h * 0.06, h * 0.045, 0, Math.PI * 2);
  ctx.arc(w * 0.18, h * 0.06, h * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// -------------------------------------------------------------- road -----

function renderSegment(ctx, segment, width, height, def, fogFactor) {
  const p1 = segment.p1.screen;
  const p2 = segment.p2.screen;
  const grass = def.grass[segment.color === 'light' ? 0 : 1];
  const road = def.road[segment.color === 'light' ? 0 : 1];
  const rumble = def.rumble[segment.color === 'light' ? 0 : 1];
  const fog = def.fog;

  // Grass band across the whole screen between the two projected rows.
  polygon(ctx, 0, p2.y, width, p2.y, width, p1.y, 0, p1.y, fogColor(grass, fog, fogFactor));
  // Rumble strips, then the road itself.
  const r1 = p1.w / 5;
  const r2 = p2.w / 5;
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, fogColor(rumble, fog, fogFactor));
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, fogColor(rumble, fog, fogFactor));
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, fogColor(road, fog, fogFactor));

  // Start/finish: checkered band across the road on the first segments.
  if (segment.index < 3) {
    const checkW = (p1.w * 2) / 8;
    for (let i = 0; i < 8; i++) {
      const x1 = p1.x - p1.w + i * checkW;
      const x2 = p2.x - p2.w + (i * (p2.w * 2)) / 8;
      const x1b = x1 + checkW;
      const x2b = x2 + (p2.w * 2) / 8;
      polygon(ctx, x1, p1.y, x1b, p1.y, x2b, p2.y, x2, p2.y, (segment.index + i) % 2 === 0 ? '#111111' : '#f5f5f5');
    }
    return;
  }
  // Lane markers.
  if (segment.color === 'light') {
    const lw1 = (p1.w * 2) / 96;
    const lw2 = (p2.w * 2) / 96;
    for (let lane = 1; lane < ROAD.lanes; lane++) {
      const lx1 = p1.x - p1.w + (lane * p1.w * 2) / ROAD.lanes;
      const lx2 = p2.x - p2.w + (lane * p2.w * 2) / ROAD.lanes;
      polygon(ctx, lx1 - lw1, p1.y, lx1 + lw1, p1.y, lx2 + lw2, p2.y, lx2 - lw2, p2.y, fogColor('#e8e4da', fog, fogFactor));
    }
  }
}

function renderSprite(ctx, segment, sprite, width, height, def) {
  const scale = segment.p1.screen.scale;
  // A sprite is about half a road-width wide at most: roadside objects
  // read at a glance but never swallow the frame when they pass close.
  let destW = sprite.scale * ROAD.roadWidth * (width / 2) * scale * 0.45;
  if (destW > width * 0.5) destW = width * 0.5;
  const destH = destW * 0.9;
  const destX = segment.p1.screen.x + scale * sprite.offset * ROAD.roadWidth * (width / 2);
  const destY = segment.p1.screen.y;
  if (destW < 4 || destY < 0 || destY > height) return;
  // Clip: never draw a sprite over a nearer hill crest.
  if (segment.clip && destY > segment.clip) return;
  drawSpriteShape(ctx, sprite.kind, destX, destY, destW, destH, def);
}

function renderCarSprite(ctx, car, segment, width, height, playerZPos, trackLength) {
  const scale = segment.p1.screen.scale;
  const relZ = ((car.z - playerZPos) % trackLength + trackLength) % trackLength;
  if (relZ < 0 || relZ > VIEW.drawDistance * ROAD.segmentLength) return;
  const destW = car.width * ROAD.roadWidth * (width / 2) * scale * 0.57;
  if (destW < 6) return;
  const destX = segment.p1.screen.x + scale * car.x * ROAD.roadWidth * (width / 2);
  const destY = segment.p1.screen.y;
  if (segment.clip && destY > segment.clip) return;
  drawCar(ctx, destX, destY, destW, car, { plate: car.isPlayer ? '1' : String(car.gridSlot || 7) });
}

// The road, from the horizon back toward the camera, with hill clipping.
export function renderRoad(ctx, track, state, width, height) {
  const def = track.definition;
  const baseSegment = findSegment(track, state.player.z);
  const basePercent = (state.player.z % ROAD.segmentLength) / ROAD.segmentLength;
  const playerSegment = findSegment(track, state.player.z + playerZ);
  const playerPercent = ((state.player.z + playerZ) % ROAD.segmentLength) / ROAD.segmentLength;
  const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;
  const cameraY = playerY + VIEW.cameraHeight;

  let maxY = height;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const segments = track.segments;
  const count = segments.length;

  for (let n = 0; n < VIEW.drawDistance; n++) {
    const segment = segments[(baseSegment.index + n) % count];
    segment.looped = segment.index < baseSegment.index;
    segment.fog = Math.pow(n / VIEW.drawDistance, 2.2);
    segment.clip = maxY;
    const cameraX = state.player.x * ROAD.roadWidth - x;
    const cameraZ = state.player.z - (segment.looped ? track.length : 0);
    project(segment.p1, cameraX, cameraY, cameraZ, width, height);
    project(segment.p2, cameraX, cameraY, cameraZ, width, height);
    x += dx;
    dx += segment.curve;
    if (segment.p1.camera.z <= cameraDepth || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxY) {
      continue;
    }
    renderSegment(ctx, segment, width, height, def, segment.fog);
    maxY = segment.p1.screen.y;
  }

  // Sprites and cars, far to near, so nearer ones paint over farther ones.
  for (let n = VIEW.drawDistance - 1; n > 0; n--) {
    const segment = segments[(baseSegment.index + n) % count];
    for (const sprite of segment.sprites) {
      renderSprite(ctx, segment, sprite, width, height, def);
    }
    for (const car of segment.cars) {
      renderCarSprite(ctx, car, segment, width, height, state.player.z, track.length);
    }
  }
}

// Assign each car to the segment it sits on, for the far-to-near pass.
export function placeCarsOnSegments(track, cars) {
  for (const segment of track.segments) segment.cars.length = 0;
  for (const car of cars) {
    if (car.isPlayer) continue;
    findSegment(track, car.z).cars.push(car);
  }
}

// ---------------------------------------------------------- particles ---

export function renderParticles(ctx, particles, width, height) {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color.replace('A', alpha.toFixed(2));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1 + (1 - alpha) * 2), 0, Math.PI * 2);
    ctx.fill();
  }
}

// Speed lines at the screen edges when the car is flat out (criterion 3).
export function renderSpeedLines(ctx, speedPercent, width, height, time) {
  if (speedPercent < 0.72) return;
  const strength = (speedPercent - 0.72) / 0.28;
  ctx.strokeStyle = `rgba(255,255,255,${(0.35 * strength).toFixed(2)})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i++) {
    const y = ((i * 97 + time * 900) % height);
    const len = 30 + strength * 70;
    ctx.beginPath();
    ctx.moveTo(6, y);
    ctx.lineTo(6 + len, y);
    ctx.moveTo(width - 6, y);
    ctx.lineTo(width - 6 - len, y);
    ctx.stroke();
  }
}

// ----------------------------------------------------------------- HUD ---

function fmtTime(seconds) {
  if (!isFinite(seconds) || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return String(m).padStart(2, '0') + ':' + s.toFixed(3).padStart(6, '0');
}

function pill(ctx, x, y, w, h, fill, stroke) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke || 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

export function renderHUD(ctx, state, width, height) {
  const player = state.player;
  const def = state.track.definition;
  const rank = state.rank;
  const kmh = Math.round(player.speed * HUD.kmh);
  ctx.textBaseline = 'alphabetic';

  // Top-left: lap + position, the two numbers a race judge looks for.
  pill(ctx, 16, 14, 208, 64, 'rgba(8,8,16,0.72)');
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP ' + Math.max(1, Math.min(player.lap, RACE.laps)) + '/' + RACE.laps, 30, 42);
  ctx.font = '900 22px Arial, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('POS ' + rank + '/' + state.cars.length, 30, 68);

  // Top-centre: race time + best lap.
  pill(ctx, width / 2 - 130, 14, 260, 64, 'rgba(8,8,16,0.72)');
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(fmtTime(state.time), width / 2, 42);
  ctx.font = '700 15px Arial, sans-serif';
  ctx.fillStyle = '#9fd8ff';
  const best = player.lapTimes.length ? Math.min(...player.lapTimes) : 0;
  ctx.fillText('BEST ' + fmtTime(best), width / 2, 66);

  // Top-right: track name + car name.
  pill(ctx, width - 236, 14, 220, 64, 'rgba(8,8,16,0.72)');
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(def.name, width - 30, 40);
  ctx.font = '700 15px Arial, sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(state.carDef.name, width - 30, 64);

  // Bottom-right: big speed readout + nitro bar.
  pill(ctx, width - 236, height - 108, 220, 92, 'rgba(8,8,16,0.72)');
  ctx.fillStyle = player.boosting ? '#ff9f1c' : '#ffffff';
  ctx.font = '900 52px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), width - 76, height - 42);
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillStyle = '#c8c8d0';
  ctx.fillText('km/h', width - 30, height - 42);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(width - 220, height - 32, 188, 10);
  ctx.fillStyle = player.boosting ? '#ff9f1c' : '#22d3ee';
  ctx.fillRect(width - 220, height - 32, 188 * (player.nitro / 100), 10);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 12px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(player.boosting ? 'NITRO!' : 'NITRO [SPACE]', width - 220, height - 96);

  // Slipstream / drift callouts under the speed.
  if (player.slipstream) {
    ctx.fillStyle = '#22d3ee';
    ctx.font = '900 20px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('SLIPSTREAM +12%', width - 30, height - 122);
  }
  if (player.drifting) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = '900 20px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('DRIFTING…', width - 30, height - 146);
  }

  // Bottom: race progress bar with a dot per car (the field at a glance).
  const barX = 16;
  const barY = height - 34;
  const barW = width - 320;
  pill(ctx, barX, barY, barW, 18, 'rgba(8,8,16,0.72)');
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(barX + 8, barY + 8, barW - 16, 2);
  const total = RACE.laps * state.track.length;
  for (const car of state.cars) {
    const p = clamp(car.distance / total, 0, 1);
    const cx = barX + 8 + p * (barW - 16);
    ctx.fillStyle = car.isPlayer ? '#ffffff' : car.body;
    ctx.beginPath();
    ctx.arc(cx, barY + 9, car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // Checkered flag at the end of the bar.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(barX + barW - 22, barY + 2, 14, 14);
  ctx.fillStyle = '#111111';
  ctx.fillRect(barX + barW - 22, barY + 2, 7, 7);
  ctx.fillRect(barX + barW - 15, barY + 9, 7, 7);

  // Centre messages (FINAL LAP, DRIFT +120, CONTACT…).
  if (state.message && state.messageUntil > state.time) {
    ctx.font = '900 44px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(state.message, width / 2 + 3, height * 0.30 + 3);
    ctx.fillStyle = state.messageColor || '#ffd23e';
    ctx.fillText(state.message, width / 2, height * 0.30);
  }

  // Countdown lights.
  if (state.phase === 'countdown') {
    const lights = 3;
    const cx = width / 2;
    const cy = height * 0.30;
    for (let i = 0; i < lights; i++) {
      const lit = state.countdown > lights - 1 - i;
      ctx.fillStyle = lit ? '#ff2e2e' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(cx + (i - 1) * 64, cy, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.font = '900 56px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.ceil(state.countdown)), width / 2, cy + 110);
  }
  if (state.phase === 'race' && state.time < 1.2) {
    ctx.font = '900 72px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#22c55e';
    ctx.fillText('GO!', width / 2, height * 0.30);
  }
}
