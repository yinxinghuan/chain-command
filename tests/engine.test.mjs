import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, fire, update, domainRadius, simulateWithFrames, STEP } from '../src/engine.js';

test('a tap creates an authoritative domain immediately and spends exactly one shot', () => {
  const game = createGame();
  assert.equal(fire(game, 180, 280), true);
  assert.equal(game.phase, 'playing');
  assert.equal(game.shots, 2);
  assert.equal(game.domains.length, 1);
  assert.equal(domainRadius(game.domains[0]), 12);
});

test('each wave is limited to three shots with no automatic refund', () => {
  const game = createGame();
  fire(game, 100, 200); fire(game, 180, 250); fire(game, 260, 300);
  assert.equal(game.shots, 0);
  assert.equal(fire(game, 180, 350), false);
  assert.equal(game.domains.length, 3);
  for (let i = 0; i < 5 * 120; i++) update(game, STEP);
  assert.equal(game.shots, 0, 'shots must not return before the 6-second wave boundary');
  for (let i = 0; i < 121; i++) update(game, STEP);
  assert.equal(game.wave, 1);
  assert.equal(game.shots, 3, 'next wave starts with exactly three shots');
});

test('the same scheduled inputs resolve identically at 30fps and 60fps', () => {
  const actions = [
    { t: .2, x: 180, y: 260 }, { t: 1.4, x: 220, y: 360 }, { t: 3.0, x: 110, y: 430 },
    { t: 6.1, x: 180, y: 280 }, { t: 7.3, x: 245, y: 385 }, { t: 9.8, x: 90, y: 470 },
    { t: 12.1, x: 180, y: 300 }, { t: 14.0, x: 110, y: 405 }, { t: 16.4, x: 250, y: 465 },
    { t: 18.1, x: 180, y: 270 }, { t: 20.2, x: 230, y: 390 }, { t: 22.5, x: 100, y: 480 },
    { t: 24.1, x: 180, y: 290 }, { t: 26.2, x: 240, y: 410 }, { t: 28.4, x: 120, y: 500 },
  ];
  assert.deepEqual(simulateWithFrames(30, actions), simulateWithFrames(60, actions));
});

test('active intercepts can spawn authoritative secondary chain domains', () => {
  const game = createGame();
  game.phase = 'playing';
  for (let i = 0; i < 180; i++) update(game, STEP);
  const target = game.threats.find(threat => threat.alive);
  fire(game, target.x, target.y);
  for (let i = 0; i < 30; i++) update(game, STEP);
  assert.ok(game.intercepted > 0);
  assert.ok(game.bestChain >= 1);
});
