// SENJA GP — shots.js
// One job: stage the live game for screenshots. Each shot drives the real
// game (same physics, same renderer) to a chosen moment and freezes it, so
// every screenshot is a render of the game's own code, never a mock.

export function applyShot(game, name, seed) {
  const known = ['cover', 'menu', 'countdown', 'drift', 'finish'];
  if (!known.includes(name)) return;
  game.stageShot(name, seed || 7);
}
