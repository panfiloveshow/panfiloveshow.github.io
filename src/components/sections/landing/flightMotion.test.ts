import assert from 'node:assert/strict';
import { nextFlightY } from './flightMotion.ts';

const step = 704;

// Sparse input, a reversal and a late frame during the robot's exit.
for (const hz of [30, 60, 90, 120]) {
  const dt = 1000 / hz;
  const offsets = [2267, 2302, 2327, 2344, 2353, 2358, 2362, 2365, 2366, 2367,
    2368, 2369, 2369, 2369, 2366, 2353, 2330, 2302, 2290, 2267, 2252, 2242];
  let y = offsets[0];
  let previous = y;
  for (const target of offsets) {
    for (let i = 0; i < hz / 30; i++) {
      const next = nextFlightY(y, previous, target, step, dt);
      assert.ok(next >= Math.min(y, target) && next <= Math.max(y, target));
      assert.ok(Math.abs(next - target) <= step * .15);
      previous = target;
      y = next;
    }
  }
  for (let i = 0; i < hz / 2; i++) y = nextFlightY(y, previous, previous, step, dt);
  assert.equal(y, previous);
}

const frame = 1000 / 60;
const first = nextFlightY(0, 0, 8, step, frame);
const second = nextFlightY(first, 8, 8, step, frame);
assert.ok(0 < first && first < second && second < 8);
assert.ok(nextFlightY(second, 8, 0, step, frame) < second);
assert.equal(nextFlightY(100, 100, 150, step, 1000 / 30), nextFlightY(100, 100, 150, step, 24));
assert.equal(nextFlightY(100, 100, 150, step, 180), nextFlightY(100, 100, 150, step, 24));
assert.ok(nextFlightY(100, 100, 150, step, 180) < 125);
assert.ok(nextFlightY(0, 0, 400, step, frame) >= 400 - step * .15);
console.log('flight motion: ok');
