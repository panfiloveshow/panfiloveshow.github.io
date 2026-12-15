// A touch scroll can deliver several positions together, then skip the next
// display frame. Spread each sample over two frames without predicting ahead.
export function nextFlightY(current: number, previous: number, target: number, step: number, elapsed: number) {
  const delta = target - current;
  if (Math.abs(delta) < .1) return target;

  // On reversal the old sample must not pull the picture away from the finger.
  const midpoint = (previous + target) / 2;
  const aim = (midpoint - current) * delta > 0 && Math.abs(midpoint - current) < Math.abs(delta)
    ? midpoint : target;
  // Ignore small timing jitter around 60 Hz. At 30 Hz and after a stall,
  // consume at most 24 ms per frame so a late sample cannot rush the zoom.
  const dt = elapsed > 14 && elapsed < 19 ? 1000 / 60 : Math.min(elapsed, 24);
  const blend = 1 - Math.exp(-dt / 32);
  const travel = Math.abs(aim - current) * blend;
  // Ease into fast flings instead of jumping to a batch of late events.
  // Keep the lag inside the overlap where both chapters are still drawn.
  const distance = Math.abs(delta);
  const speedLimit = step * dt / 1150 + Math.max(0, distance - step * .08) * blend;
  const advance = Math.max(distance - step * .15, Math.min(travel, speedLimit));
  return current + Math.sign(delta) * advance;
}
