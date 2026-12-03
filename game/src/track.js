// SENJA GP — track.js
// One job: build a track from sections into road segments, and answer
// "which segment is at this distance along the track".

import { ROAD } from './config.js';

function easeIn(a, b, percent) {
  return a + (b - a) * percent * percent;
}

function easeInOut(a, b, percent) {
  return a + (b - a) * (-Math.cos(percent * Math.PI) / 2 + 0.5);
}

function makeSegment(index) {
  return {
    index,
    curve: 0,
    sprites: [],
    cars: [],
    p1: { world: { x: 0, y: 0, z: index * ROAD.segmentLength }, camera: {}, screen: {} },
    p2: { world: { x: 0, y: 0, z: (index + 1) * ROAD.segmentLength }, camera: {}, screen: {} },
    fog: 0,
    clip: 0,
    looped: false,
    color: 'dark',
  };
}

function addSegment(track, curve, y) {
  const n = track.segments.length;
  const segment = makeSegment(n);
  segment.curve = curve;
  segment.p1.world.y = track.lastY;
  segment.p2.world.y = y;
  track.lastY = y;
  track.segments.push(segment);
  return segment;
}

// One section of road: eases into the curve, holds it, eases out, while the
// elevation eases from the section start to its end.
function addRoad(track, enter, hold, leave, curve, hill) {
  const startY = track.lastY;
  const endY = startY + hill * ROAD.segmentLength;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(track, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(track, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(track, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

export function buildTrack(definition) {
  const track = { definition, segments: [], lastY: 0 };
  for (const section of definition.sections) {
    addRoad(track, section.enter, section.hold, section.leave, section.curve, section.hill);
  }
  // The start/finish straight needs enough room for the grid and the
  // checkered line, so the first section is a straight by construction.
  const length = track.segments.length * ROAD.segmentLength;
  // Colour bands: alternate light/dark every rumbleLength segments.
  for (const segment of track.segments) {
    segment.color = Math.floor(segment.index / ROAD.rumbleLength) % 2 === 0 ? 'light' : 'dark';
  }
  return { ...track, length };
}

export function findSegment(track, z) {
  const count = track.segments.length;
  const index = Math.floor(z / ROAD.segmentLength) % count;
  return track.segments[(index + count) % count];
}

// Place a roadside decoration on a segment. offset is in road-width units
// from the road centre (negative left, positive right); kind names the
// sprite render.js draws for it.
export function addSprite(track, segmentIndex, kind, offset, scale) {
  const segment = track.segments[((segmentIndex % track.segments.length) + track.segments.length) % track.segments.length];
  segment.sprites.push({ kind, offset, scale: scale || 1 });
}

// Scatter decoration along the whole track from a seed, keeping the start
// straight clear so the grid and finish line stay readable.
export function decorateTrack(track, random) {
  const kinds = ['palm', 'billboard', 'grandstand', 'rock', 'tree', 'gantry', 'lamp'];
  const count = track.segments.length;
  for (let i = 40; i < count; i += 3) {
    if (random() < 0.20) {
      const side = random() < 0.5 ? -1 : 1;
      const kind = kinds[Math.floor(random() * kinds.length)];
      const offset = side * (1.6 + random() * 2.4);
      addSprite(track, i, kind, offset, 0.8 + random() * 0.7);
    }
  }
  // A chevron board before every hard corner, so braking points read.
  for (const segment of track.segments) {
    if (Math.abs(segment.curve) >= 4 && segment.index % 12 === 0) {
      addSprite(track, segment.index - 4, 'chevron', segment.curve > 0 ? 2.4 : -2.4, 0.5);
    }
  }
}
