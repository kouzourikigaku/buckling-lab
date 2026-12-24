import test from 'node:test';
import assert from 'node:assert/strict';
import { elasticMoment, modeAt } from './ltb.ts';

test('等曲げの半波で中央の傾きはゼロ、左右の傾きは逆', () => {
  const at = (r: number) => modeAt(r, 6, 0.5, 0.3);
  assert.equal(at(0).u, 0);
  assert.equal(at(0.5).theta, 0.3);
  assert.ok(Math.abs(at(0.5).slope) < 1e-12);
  assert.ok(Math.abs(at(0.25).slope + at(0.75).slope) < 1e-12);
});
test('等曲げで区間長を半減する効果はねじりと反りの割合で変わる', () => {
  const ratio = (j: number, w: number) => elasticMoment(3, 1, j, w) / elasticMoment(6, 1, j, w);
  assert.equal(ratio(1, 0), 2);
  assert.equal(ratio(0, 1), 4);
  assert.ok(Math.abs(ratio(1, (6 / Math.PI) ** 2) - Math.sqrt(10)) < 1e-12);
});
