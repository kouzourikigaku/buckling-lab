import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alpha, corner2, usage2 } from './beamcolumn.ts';
import { check } from './check.ts';

test('照査② は、局部座屈の許容値が σy のとき、曲げの許容値が σy の照査①より小さい', () => {
  // n = 0.3、曲げ 0.2 + 0.1、全体座屈の許容値 0.7
  const pey = 4;
  const pez = 1.2;
  const u1 = usage2(0.3, 0.2, 0.1, 0.7, pey, pez);
  const u2 = corner2(0.3, 0.2, 0.1, 1, pey, pez);
  assert.ok(u2 < u1);
  assert.ok(Math.abs(u2 - (0.3 + 0.2 / alpha(0.3, pey) + 0.1 / alpha(0.3, pez))) < 1e-12);
});

test('板が薄く柱が太短いと、照査② の方が厳しい', () => {
  // 全体座屈の低減なし(pu = pcl)、pcl = 0.5、曲げが大きい
  const pey = 50;
  const pez = 50;
  const pcl = 0.5;
  assert.ok(corner2(0.1, 0.25, 0, pcl, pey, pez) > usage2(0.1, 0.25, 0, pcl, pey, pez));
});

test('check() の照査② は、σc + σbcy/αy + σbcz/αz を σcl で割った値', () => {
  const r = check({ sy: 315, E: 2e5, nu: 0.3, b: 500, t: 12, k: 4, slenderY: 40, slenderZ: 60, sc: 80, sbcy: 40, sbcz: 30, sbgy: 315 });
  assert.ok(r.valid);
  const want = 80 + 40 / r.alphaY + 30 / r.alphaZ;
  assert.ok(Math.abs(r.corner - want) < 1e-9);
  assert.ok(Math.abs(r.u4 - want / r.scl) < 1e-12);
});
