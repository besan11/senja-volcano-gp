// SENJA GP — physics.js
// One job: move every car, score the race (laps, positions, times) and
// resolve collisions. No drawing here.

import { RACE, ROAD } from './config.js';
import { findSegment } from './track.js';

export function makePlayerCar(carDef) {
  return {
    name: 'YOU',
    body: carDef.body,
    dark: carDef.dark,
    trim: carDef.trim,
    spoiler: carDef.spoiler,
    z: 0,
    x: 0,
    speed: 0,
    topSpeed: RACE.maxSpeed * carDef.topSpeed,
    accel: RACE.accel * carDef.accel,
    grip: carDef.grip,
    lap: 0, // the grid sits behind the line: lap 1 starts at the first crossing
    lapStart: 0,
    lapTimes: [],
    finished: false,
    finishTime: 0,
    nitro: 100,
    boosting: false,
    drifting: false,
    driftTime: 0,
    slipstream: false,
    steer: 0,
    isPlayer: true,
    width: 0.42,
    distance: 0, // total distance covered, never wraps: positions use this
  };
}

export function makeRivalCar(def, gridSlot, trackLength, random) {
  const rnd = random || Math.random;
  return {
    name: def.name,
    body: def.body,
    dark: def.dark,
    trim: '#ffffff',
    spoiler: def.spoiler,
    // Grid slots sit just behind the start line (z near the track end), on
    // lap 0: crossing the line starts their first lap, it does not end one.
    z: trackLength - gridSlot * 420,
    x: gridSlot % 2 === 0 ? -0.45 : 0.45,
    speed: 0,
    topSpeed: RACE.maxSpeed * def.skill,
    accel: RACE.accel * 1.0,
    grip: 1,
    lap: 0,
    lapStart: 0,
    lapTimes: [],
    finished: false,
    finishTime: 0,
    nitro: 100,
    boosting: false,
    drifting: false,
    driftTime: 0,
    slipstream: false,
    steer: 0,
    isPlayer: false,
    width: 0.42,
    gridSlot: gridSlot,
    wobble: rnd() * Math.PI * 2,
    targetX: 0,
    distance: -gridSlot * 420, // grid slots sit behind the line
  };
}

export function resetGrid(cars, trackLength) {
  cars.forEach((car, i) => {
    // Grid order: slot 1 nearest the line, the player last. Every car sits
    // behind the line on lap 0; the first crossing starts lap 1.
    const slot = car.isPlayer ? cars.length : i;
    car.z = trackLength - slot * 420;
    car.x = i % 2 === 0 ? -0.45 : 0.45;
    car.speed = 0;
    car.lap = 0;
    car.lapStart = 0;
    car.lapTimes = [];
    car.finished = false;
    car.finishTime = 0;
    car.nitro = 100;
    car.boosting = false;
    car.drifting = false;
    car.driftTime = 0;
    car.distance = -slot * 420;
  });
}

// Total distance covered, used for positions. Never wraps, so a rival on
// the grid behind the line never ranks ahead of the player.
export function progress(car, trackLength) {
  return car.distance;
}

export function positions(cars, trackLength) {
  const sorted = [...cars].sort((a, b) => progress(b, trackLength) - progress(a, trackLength));
  const rank = new Map();
  sorted.forEach((car, i) => rank.set(car, i + 1));
  return rank;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function increase(start, increment, max) {
  let result = start + increment;
  while (result >= max) result -= max;
  while (result < 0) result += max;
  return result;
}

// One physics step for the player. input: {up, down, left, right, nitro,
// drift}. Returns events the HUD/sound should show this step.
export function stepPlayer(car, input, dt, track, state) {
  const events = [];
  const trackLength = track.length;
  const segment = findSegment(track, car.z + 0);
  const playerSegment = segment;
  const speedPercent = car.speed / car.topSpeed;
  const dx = dt * 2.4 * speedPercent;

  car.steer = 0;
  if (input.left) car.steer = -1;
  if (input.right) car.steer = 1;

  const startZ = car.z;
  // Steering: full lock at low speed, lighter at top speed; curves throw
  // the car outward (brake early to hold the line — criterion 2). A drift
  // scrubs the slide instead of throwing the car off the road.
  car.x += dx * car.steer * 0.9;
  const throwOut = car.drifting ? 0.5 : 1;
  car.x -= dx * speedPercent * playerSegment.curve * RACE.centrifugal * 0.3 / car.grip * throwOut;

  // Drift: hold drift + steer at speed. The rear steps out, nitro charges.
  const wantDrift = input.drift && Math.abs(car.steer) > 0 && speedPercent > 0.45;
  if (wantDrift) {
    car.drifting = true;
    car.driftTime += dt;
    car.x += dx * car.steer * 0.18;
    car.nitro = clamp(car.nitro + RACE.driftGain * dt, 0, 100);
    if (car.driftTime > 0.9 && !car.driftNoted) {
      car.driftNoted = true;
      events.push({ type: 'drift', text: 'DRIFT +' + Math.round(car.driftTime * 100) });
    }
  } else {
    if (car.drifting && car.driftTime > 0.9) {
      events.push({ type: 'drift', text: 'DRIFT +' + Math.round(car.driftTime * 100) });
    }
    car.drifting = false;
    car.driftTime = 0;
    car.driftNoted = false;
  }

  // Nitro: burns the meter, lifts the top speed, paints flames.
  car.boosting = false;
  let topSpeed = car.topSpeed;
  if (input.nitro && car.nitro > 0 && speedPercent > 0.2) {
    car.boosting = true;
    topSpeed = car.topSpeed * RACE.nitroBoost;
    car.nitro = clamp(car.nitro - RACE.nitroDrain * dt, 0, 100);
  } else {
    car.nitro = clamp(car.nitro + RACE.nitroGain * dt, 0, 100);
  }

  // Slipstream: tucked behind a rival, the car gains top speed. dz wraps
  // around the start line, so a rival just past it still counts as ahead.
  car.slipstream = false;
  for (const other of state.cars) {
    if (other === car || other.finished) continue;
    let dz = other.z - car.z;
    dz = ((dz % trackLength) + trackLength) % trackLength;
    if (dz > trackLength / 2) dz -= trackLength;
    if (dz > 0 && dz < 900 && Math.abs(other.x - car.x) < 0.35) {
      car.slipstream = true;
      topSpeed *= RACE.slipstreamBoost;
      break;
    }
  }

  // Longitudinal: accelerate, brake, coast, off-road drag.
  if (input.up) {
    car.speed += car.accel * dt;
  } else {
    car.speed -= RACE.decel * dt;
  }
  if (input.down) car.speed -= RACE.brake * dt;
  if (Math.abs(car.x) > 1) {
    if (car.speed > RACE.offRoadLimit) car.speed -= RACE.offRoadDecel * dt;
    if (Math.abs(car.x) > 1.6 && !car.offroadNoted) {
      car.offroadNoted = true;
      events.push({ type: 'offroad', text: 'OFF TRACK' });
    }
  } else {
    car.offroadNoted = false;
  }
  car.speed = clamp(car.speed, 0, topSpeed);
  car.z = increase(car.z, dt * car.speed, trackLength);
  car.distance += dt * car.speed;

  // Lap counting: crossing the start line wraps z and ends a lap. A grid
  // car starts on lap 0, so its first crossing starts lap 1 and records
  // no lap time — the run to the line is not a lap.
  if (car.z < startZ && !car.finished) {
    if (car.lap >= 1) car.lapTimes.push(state.time - car.lapStart);
    car.lap += 1;
    car.lapStart = state.time;
    if (car.lap > RACE.laps) {
      car.finished = true;
      car.finishTime = state.time;
      events.push({ type: 'finish', text: 'FINISH' });
    } else if (car.lap === RACE.laps) {
      events.push({ type: 'lap', text: 'FINAL LAP' });
    } else {
      events.push({ type: 'lap', text: 'LAP ' + car.lap + '/' + RACE.laps });
    }
  }

  // Keep the car on the world: soft wall at the road edge.
  car.x = clamp(car.x, -2.4, 2.4);
  return events;
}

// One physics step for a rival. They chase a target speed, steer toward the
// racing line, dodge the car ahead, and rubber-band a little so the field
// stays close for a whole race (criterion 2).
export function stepRival(car, dt, track, state) {
  const trackLength = track.length;
  const segment = findSegment(track, car.z);
  const player = state.cars[0];
  const gap = progress(player, trackLength) - progress(car, trackLength);

  let target = car.topSpeed;
  if (gap > 2500) target *= 1.05; // behind: push to catch up
  if (gap < -2500) target *= 0.96; // ahead: ease off, keep it close
  if (Math.abs(segment.curve) >= 4) target *= 0.82; // brake for hard corners

  if (car.speed < target) car.speed += car.accel * dt;
  else car.speed -= RACE.decel * dt * 1.4;
  car.speed = clamp(car.speed, 0, car.topSpeed * 1.06);

  // Steering: follow the racing line with a slow wobble, dodge traffic.
  car.wobble += dt * 0.7;
  let wantX = -segment.curve * 0.14 + Math.sin(car.wobble) * 0.18;
  for (const other of state.cars) {
    if (other === car) continue;
    let dz = other.z - car.z;
    dz = ((dz % trackLength) + trackLength) % trackLength;
    if (dz > trackLength / 2) dz -= trackLength;
    if (dz > 0 && dz < 700 && Math.abs(other.x - car.x) < 0.5) {
      wantX = other.x > car.x ? other.x - 0.7 : other.x + 0.7;
    }
  }
  const steer = clamp(wantX - car.x, -1, 1);
  car.steer = steer;
  car.x += steer * dt * 1.1 * (car.speed / car.topSpeed + 0.2);
  car.x = clamp(car.x, -0.9, 0.9);

  const startZ = car.z;
  car.z = increase(car.z, dt * car.speed, trackLength);
  car.distance += dt * car.speed;
  if (car.z < startZ && !car.finished) {
    if (car.lap >= 1) car.lapTimes.push(state.time - car.lapStart);
    car.lap += 1;
    car.lapStart = state.time;
    if (car.lap > RACE.laps) {
      car.finished = true;
      car.finishTime = state.time;
    }
  }
}

// Player vs rival contact: the player loses speed and is pushed aside.
// dz wraps around the start line, so the grid behind the line still counts.
export function resolveCollisions(player, cars, trackLength) {
  for (const other of cars) {
    if (other === player) continue;
    let dz = other.z - player.z;
    dz = ((dz % trackLength) + trackLength) % trackLength;
    if (dz > trackLength / 2) dz -= trackLength;
    if (Math.abs(dz) < 220 && Math.abs(other.x - player.x) < 0.45) {
      if (player.speed > other.speed) {
        player.speed *= RACE.collisionSlow;
        player.x += player.x < other.x ? -0.35 : 0.35;
        return { type: 'hit', text: 'CONTACT' };
      }
    }
  }
  return null;
}
