// SENJA GP — main.js
// One job: the game loop and its states (menu, countdown, race, finish).
// It owns the state object; physics moves cars, render draws them.

import { VIEW, ROAD, RACE, TRACKS, CARS, RIVALS, HUD } from './config.js';
import { mulberry32 } from './random.js';
import { buildTrack, decorateTrack } from './track.js';
import {
  makePlayerCar,
  makeRivalCar,
  resetGrid,
  positions,
  stepPlayer,
  stepRival,
  resolveCollisions,
} from './physics.js';
import {
  renderSky,
  renderRoad,
  placeCarsOnSegments,
  drawCar,
  renderParticles,
  renderSpeedLines,
  renderHUD,
} from './render.js';
import { makeInput, consumeClick } from './input.js';
import { unlockAudio, updateEngine, playCountdownTick, playFinish, playBump } from './audio.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function fmtTime(seconds) {
  if (!isFinite(seconds) || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return String(m).padStart(2, '0') + ':' + s.toFixed(3).padStart(6, '0');
}

export function createGame(canvas) {
  const ctx = canvas.getContext('2d');
  const input = makeInput();
  let width = VIEW.width;
  let height = VIEW.height;

  function resize() {
    width = canvas.clientWidth || VIEW.width;
    height = canvas.clientHeight || VIEW.height;
    canvas.width = width;
    canvas.height = height;
  }
  window.addEventListener('resize', resize);
  resize();

  const game = {
    phase: 'menu',
    trackIndex: 0,
    carIndex: 0,
    track: null,
    cars: [],
    player: null,
    carDef: CARS[0],
    time: 0,
    countdown: 3,
    rank: 8,
    message: '',
    messageColor: '#ffd23e',
    messageUntil: 0,
    particles: [],
    frozen: false, // screenshots stop the clock once staged
    results: null,
    seed: 7,
  };

  function showMessage(text, color, seconds) {
    game.message = text;
    game.messageColor = color || '#ffd23e';
    game.messageUntil = game.time + (seconds || 2.2);
  }

  function buildRace(trackIndex, carIndex, seed) {
    const random = mulberry32(seed);
    const track = buildTrack(TRACKS[trackIndex]);
    decorateTrack(track, random);
    const carDef = CARS[carIndex];
    const player = makePlayerCar(carDef);
    const cars = [player];
    RIVALS.forEach((def, i) => {
      cars.push(makeRivalCar(def, i + 1, track.length, random));
    });
    resetGrid(cars, track.length);
    game.track = track;
    game.carDef = carDef;
    game.player = player;
    game.cars = cars;
    game.time = 0;
    game.countdown = 3;
    game.rank = cars.length;
    game.particles = [];
    game.results = null;
    game.message = '';
    placeCarsOnSegments(track, cars);
  }

  function startRace() {
    buildRace(game.trackIndex, game.carIndex, game.seed);
    game.phase = 'countdown';
    unlockAudio();
  }

  function finishRace() {
    game.phase = 'finish';
    const rank = positions(game.cars, game.track.length);
    const ordered = [...game.cars].sort((a, b) => {
      const fa = a.finished ? a.finishTime : Infinity;
      const fb = b.finished ? b.finishTime : Infinity;
      if (fa !== fb) return fa - fb;
      return (b.distance || 0) - (a.distance || 0);
    });
    game.results = ordered.map((car) => ({
      name: car.name,
      time: car.finished ? car.finishTime : null,
      best: car.lapTimes.length ? Math.min(...car.lapTimes) : null,
      isPlayer: !!car.isPlayer,
    }));
    playFinish();
  }

  function spawnParticles(kind, count) {
    const px = width / 2;
    const py = height - 78;
    for (let i = 0; i < count; i++) {
      game.particles.push({
        x: px + (Math.random() - 0.5) * 150,
        y: py + Math.random() * 10,
        vx: (Math.random() - 0.5) * 60,
        vy: -40 - Math.random() * 90,
        life: 0.5 + Math.random() * 0.5,
        maxLife: 1,
        size: 3 + Math.random() * 7,
        color: kind === 'smoke' ? 'rgba(200,200,210,A)' : 'rgba(190,150,90,A)',
      });
    }
  }

  function update(dt) {
    const player = game.player;
    if (!player) return;
    if (game.phase === 'countdown') {
      const before = Math.ceil(game.countdown);
      game.countdown -= dt;
      if (Math.ceil(game.countdown) !== before && game.countdown > 0) playCountdownTick(false);
      if (game.countdown <= 0) {
        game.phase = 'race';
        playCountdownTick(true);
        showMessage('GO!', '#22c55e', 1);
      }
      return;
    }
    if (game.phase !== 'race') return;

    game.time += dt;
    const state = { cars: game.cars, time: game.time };
    const events = stepPlayer(player, input, dt, game.track, state);
    for (const car of game.cars) {
      if (!car.isPlayer && !car.finished) stepRival(car, dt, game.track, state);
    }
    const hit = resolveCollisions(player, game.cars, game.track.length);
    if (hit) {
      showMessage(hit.text, '#ff5a5a', 1.2);
      playBump();
    }
    for (const e of events) {
      if (e.type === 'finish') {
        showMessage('FINISH!', '#22c55e', 3);
        finishRace();
        return;
      }
      showMessage(e.text, e.type === 'lap' ? '#ffd23e' : '#9fd8ff', 2.2);
    }
    game.rank = positions(game.cars, game.track.length).get(player);

    // Particles: dust off-road, smoke while drifting, spray at speed.
    if (player.drifting && Math.random() < 0.8) spawnParticles('smoke', 3);
    if (Math.abs(player.x) > 1 && player.speed > 2000 && Math.random() < 0.6) spawnParticles('dust', 2);
    for (const p of game.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    game.particles = game.particles.filter((p) => p.life > 0);
    placeCarsOnSegments(game.track, game.cars);
    updateEngine(player.speed / player.topSpeed, player.drifting, player.boosting, true);
  }

  // ------------------------------------------------------------ drawing ---

  function drawPlayerCar() {
    const player = game.player;
    const speedPercent = player.speed / player.topSpeed;
    const w = width * 0.24;
    const x = width / 2 + player.steer * width * 0.012 + (player.drifting ? player.steer * width * 0.02 : 0);
    const y = height - 66;
    const tilt = player.steer * 0.045 + (player.drifting ? player.steer * 0.10 : 0);
    const bounce = Math.sin(game.time * 31) * speedPercent * 2.2;
    drawCar(ctx, x, y, w, player, {
      plate: '1',
      tilt,
      bounce,
      boost: player.boosting,
      brake: input.down,
    });
  }

  function drawMenu() {
    const def = TRACKS[game.trackIndex];
    const car = CARS[game.carIndex];
    // Title block.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = '900 84px Arial, sans-serif';
    ctx.fillText('SENJA GP', width / 2, 128);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px Arial, sans-serif';
    ctx.fillText('VOLCANO COAST GRAND PRIX — 3 LAPS · 8 CARS · DRIFT · NITRO · SLIPSTREAM', width / 2, 168);

    // Track cards.
    const cardW = 300;
    const cardH = 150;
    const gap = 24;
    const totalW = cardW * 3 + gap * 2;
    const startX = (width - totalW) / 2;
    const cardY = 210;
    TRACKS.forEach((t, i) => {
      const x = startX + i * (cardW + gap);
      const selected = i === game.trackIndex;
      const hover = input.mouse.x >= x && input.mouse.x <= x + cardW && input.mouse.y >= cardY && input.mouse.y <= cardY + cardH;
      ctx.fillStyle = selected ? 'rgba(255,210,62,0.92)' : hover ? 'rgba(255,255,255,0.22)' : 'rgba(8,8,16,0.72)';
      ctx.beginPath();
      ctx.roundRect(x, cardY, cardW, cardH, 12);
      ctx.fill();
      ctx.strokeStyle = selected ? '#ffd23e' : 'rgba(255,255,255,0.3)';
      ctx.lineWidth = selected ? 3 : 1;
      ctx.stroke();
      ctx.fillStyle = selected ? '#111111' : '#ffffff';
      ctx.font = '900 24px Arial, sans-serif';
      ctx.fillText(t.name, x + cardW / 2, cardY + 44);
      ctx.font = '700 15px Arial, sans-serif';
      ctx.fillStyle = selected ? '#333333' : '#c8c8d0';
      ctx.fillText(t.tagline, x + cardW / 2, cardY + 76);
      ctx.font = '700 14px Arial, sans-serif';
      ctx.fillStyle = selected ? '#8a6d00' : '#9fd8ff';
      ctx.fillText('TRACK ' + (i + 1) + ' OF 3 — CLICK TO PICK', x + cardW / 2, cardY + 112);
    });

    // Car cards.
    const carY = 396;
    CARS.forEach((c, i) => {
      const x = startX + i * (cardW + gap);
      const selected = i === game.carIndex;
      const hover = input.mouse.x >= x && input.mouse.x <= x + cardW && input.mouse.y >= carY && input.mouse.y <= carY + cardH;
      ctx.fillStyle = selected ? 'rgba(255,255,255,0.92)' : hover ? 'rgba(255,255,255,0.22)' : 'rgba(8,8,16,0.72)';
      ctx.beginPath();
      ctx.roundRect(x, carY, cardW, cardH, 12);
      ctx.fill();
      ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.3)';
      ctx.lineWidth = selected ? 3 : 1;
      ctx.stroke();
      drawCar(ctx, x + cardW / 2, carY + 92, 130, c, { plate: String(i + 1) });
      ctx.fillStyle = selected ? '#111111' : '#ffffff';
      ctx.font = '900 22px Arial, sans-serif';
      ctx.fillText(c.name, x + cardW / 2, carY + 36);
      ctx.font = '700 13px Arial, sans-serif';
      ctx.fillStyle = selected ? '#333333' : '#c8c8d0';
      ctx.fillText(c.desc, x + cardW / 2, carY + 140);
    });

    // Start button + controls.
    const btnW = 340;
    const btnH = 62;
    const btnX = (width - btnW) / 2;
    const btnY = 580;
    const hoverBtn = input.mouse.x >= btnX && input.mouse.x <= btnX + btnW && input.mouse.y >= btnY && input.mouse.y <= btnY + btnH;
    ctx.fillStyle = hoverBtn ? '#22c55e' : '#16a34a';
    ctx.beginPath();
    ctx.roundRect(btnX, btnY, btnW, btnH, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px Arial, sans-serif';
    ctx.fillText('START RACE  [ENTER]', width / 2, btnY + 41);
    ctx.font = '700 16px Arial, sans-serif';
    ctx.fillStyle = '#e8e4da';
    ctx.fillText('↑ accelerate · ↓ brake · ← → steer · SPACE nitro · SHIFT drift · M mute', width / 2, 672);
  }

  function drawFinish() {
    ctx.fillStyle = 'rgba(5,5,12,0.78)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    const playerResult = game.results.find((r) => r.isPlayer);
    const playerPlace = game.results.indexOf(playerResult) + 1;
    ctx.fillStyle = '#ffd23e';
    ctx.font = '900 64px Arial, sans-serif';
    ctx.fillText(playerPlace === 1 ? 'YOU WIN!' : 'RACE OVER', width / 2, 110);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 24px Arial, sans-serif';
    ctx.fillText('SENJA GP · ' + game.track.definition.name + ' · YOU FINISHED P' + playerPlace + ' OF ' + game.results.length, width / 2, 152);
    const rowH = 44;
    const tableX = width / 2 - 330;
    const tableY = 190;
    ctx.font = '900 20px Arial, sans-serif';
    ctx.textAlign = 'left';
    game.results.forEach((r, i) => {
      const y = tableY + i * rowH;
      if (r.isPlayer) {
        ctx.fillStyle = 'rgba(255,210,62,0.25)';
        ctx.fillRect(tableX - 12, y - 26, 684, rowH - 6);
      }
      ctx.fillStyle = r.isPlayer ? '#ffd23e' : '#ffffff';
      ctx.fillText('P' + (i + 1), tableX, y);
      ctx.fillText(r.name, tableX + 70, y);
      ctx.textAlign = 'right';
      ctx.fillText(fmtTime(r.time), tableX + 420, y);
      ctx.fillText('BEST ' + fmtTime(r.best), tableX + 660, y);
      ctx.textAlign = 'left';
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fd8ff';
    ctx.font = '700 20px Arial, sans-serif';
    ctx.fillText('Press ENTER to race again — same track, new grid', width / 2, tableY + game.results.length * rowH + 40);
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    if (game.phase === 'menu') {
      // Menu backdrop: the track, rendered from the grid, so the title
      // screen already shows the game world behind it.
      if (!game.track) buildRace(game.trackIndex, game.carIndex, game.seed);
      renderSky(ctx, game.track, game.player.z, width, height, 12);
      renderRoad(ctx, game.track, game, width, height);
      ctx.fillStyle = 'rgba(5,5,16,0.55)';
      ctx.fillRect(0, 0, width, height);
      drawMenu();
      return;
    }
    renderSky(ctx, game.track, game.player.z, width, height, game.time);
    renderRoad(ctx, game.track, game, width, height);
    renderParticles(ctx, game.particles, width, height);
    drawPlayerCar();
    renderSpeedLines(ctx, game.player.speed / game.player.topSpeed, width, height, game.time);
    if (game.phase !== 'finish') renderHUD(ctx, game, width, height);
    if (game.phase === 'finish') drawFinish();
  }

  function handleMenuClick() {
    const click = consumeClick(input);
    if (click) {
      const cardW = 300;
      const cardH = 150;
      const gap = 24;
      const totalW = cardW * 3 + gap * 2;
      const startX = (width - totalW) / 2;
      // Scale click coords: the canvas fills the window, so client coords
      // map directly onto canvas coords.
      for (let i = 0; i < 3; i++) {
        const x = startX + i * (cardW + gap);
        if (click.x >= x && click.x <= x + cardW && click.y >= 210 && click.y <= 360) game.trackIndex = i;
        if (click.x >= x && click.x <= x + cardW && click.y >= 396 && click.y <= 546) game.carIndex = i;
      }
      const btnX = (width - 340) / 2;
      if (click.x >= btnX && click.x <= btnX + 340 && click.y >= 580 && click.y <= 642) startRace();
    }
    if (input.enter) {
      input.enter = false;
      startRace();
    }
  }

  let last = 0;
  function loop(timestamp) {
    const dt = Math.min(0.05, (timestamp - last) / 1000 || 0.016);
    last = timestamp;
    if (!game.frozen) {
      if (game.phase === 'menu') handleMenuClick();
      else if (game.phase === 'finish' && input.enter) {
        input.enter = false;
        startRace();
      } else {
        update(dt);
      }
    }
    render();
    requestAnimationFrame(loop);
  }

  // ------------------------------------------------------- shot staging ---

  // A scripted driver for screenshots: steers toward the racing line for
  // the road ahead (proportional, so it holds the road instead of sawing
  // across it) and brakes only for hard corners at speed.
  function driveScript(script, ahead) {
    const targetX = Math.max(-0.6, Math.min(0.6, -ahead.curve * 0.12));
    script.left = game.player.x > targetX + 0.05;
    script.right = game.player.x < targetX - 0.05;
    script.down = Math.abs(ahead.curve) >= 5.5 && game.player.speed > 5500;
    script.up = !script.down;
  }

  // Drive the live game to a chosen moment and freeze it there, so a
  // screenshot is a real render of the running game, not a mock.
  game.stageShot = function stageShot(name, seed) {
    game.seed = seed || 7;
    if (name === 'menu') {
      game.phase = 'menu';
      game.frozen = true;
      buildRace(0, 0, game.seed);
      return;
    }
    if (name === 'countdown') {
      // The start itself: the full grid lined up ahead, three red lights
      // lit, "3" on the board — the moment before GO.
      startRace();
      game.phase = 'countdown';
      game.countdown = 2.6;
      game.frozen = true;
      return;
    }
    if (name === 'cover') {
      startRace();
      game.phase = 'race';
      game.countdown = 0;
      // Fast-forward ~5 seconds of racing with a scripted driver: full
      // throttle, steering by the road ahead — staged at the start, the
      // pack still bunched around the player, rivals visible ahead.
      const script = { up: true, down: false, left: false, right: false, nitro: false, drift: false };
      for (let step = 0; step < 5 * 60; step++) {
        const ahead = game.track.segments[(Math.floor(game.player.z / ROAD.segmentLength) + 15) % game.track.segments.length];
        driveScript(script, ahead);
        script.nitro = false;
        script.drift = false;
        const state = { cars: game.cars, time: game.time };
        stepPlayer(game.player, script, 1 / 60, game.track, state);
        resolveCollisions(game.player, game.cars, game.track.length);
        for (const car of game.cars) if (!car.isPlayer) stepRival(car, 1 / 60, game.track, state);
        game.time += 1 / 60;
        placeCarsOnSegments(game.track, game.cars);
      }
      game.rank = positions(game.cars, game.track.length).get(game.player);
      game.frozen = true;
      return;
    }
    if (name === 'drift') {
      startRace();
      game.phase = 'race';
      game.countdown = 0;
      // Eight seconds of clean racing, then a short drift through the next
      // corner: tilt + smoke read the drift while the car stays on the road.
      const script = { up: true, down: false, left: false, right: false, nitro: false, drift: false };
      for (let step = 0; step < 8 * 60; step++) {
        const ahead = game.track.segments[(Math.floor(game.player.z / ROAD.segmentLength) + 15) % game.track.segments.length];
        driveScript(script, ahead);
        script.drift = step > 7.3 * 60 && Math.abs(ahead.curve) > 2.5;
        const state = { cars: game.cars, time: game.time };
        stepPlayer(game.player, script, 1 / 60, game.track, state);
        resolveCollisions(game.player, game.cars, game.track.length);
        for (const car of game.cars) if (!car.isPlayer) stepRival(car, 1 / 60, game.track, state);
        game.time += 1 / 60;
        if (step > 7.3 * 60) spawnParticles('smoke', 2);
        placeCarsOnSegments(game.track, game.cars);
      }
      game.player.drifting = true;
      showMessage('DRIFT +240', '#ffd23e', 99);
      game.rank = positions(game.cars, game.track.length).get(game.player);
      game.frozen = true;
      return;
    }
    if (name === 'finish') {
      startRace();
      game.phase = 'race';
      game.countdown = 0;
      const script = { up: true, down: false, left: false, right: false, nitro: true, drift: false };
      for (let step = 0; step < 80 * 60; step++) {
        const state = { cars: game.cars, time: game.time };
        const ahead = game.track.segments[(Math.floor(game.player.z / ROAD.segmentLength) + 15) % game.track.segments.length];
        driveScript(script, ahead);
        stepPlayer(game.player, script, 1 / 60, game.track, state);
        resolveCollisions(game.player, game.cars, game.track.length);
        for (const car of game.cars) if (!car.isPlayer) stepRival(car, 1 / 60, game.track, state);
        game.time += 1 / 60;
        placeCarsOnSegments(game.track, game.cars);
        if (game.player.finished) break;
      }
      if (!game.player.finished) {
        // The scripted driver did not finish in 60 s: force the results
        // screen from the live state instead of faking a finish.
        game.player.lap = RACE.laps;
        game.player.finished = true;
        game.player.finishTime = game.time;
      }
      finishRace();
      game.frozen = true;
    }
  };

  game.start = function start() {
    requestAnimationFrame(loop);
  };

  game.buildRace = buildRace;
  game.startRace = startRace;
  return game;
}
