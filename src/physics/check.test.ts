import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, loadFactor, inputProblem } from './check.ts';
import type { CheckInput } from './check.ts';
import { edgeParts, perry, etaFromImp } from './theory.ts';
import { plateWinter } from './plate.ts';

const base: CheckInput = { sy: 235, E: 200000, nu: 0.3, b: 350, t: 12, k: 0.43, slenderY: 10, slenderZ: 10, sc: 10, sbcy: 0, sbcz: 30, sbgy: 235 };

test('荷重倍率は、照査②(角の局部座屈)が厳しいときは②で決まる', () => {
  const r = check(base);
  assert.ok(r.u4 > r.U, `u4=${r.u4} U=${r.U}`);
  const g = loadFactor(base);
  const at = check({ ...base, sc: base.sc * g, sbcy: base.sbcy * g, sbcz: base.sbcz * g });
  assert.ok(Math.abs(Math.max(at.U, at.u4) - 1) < 1e-6, `U=${at.U} u4=${at.u4}`);
  assert.ok(Math.abs(g - 1.1415) < 2e-3, `g=${g}`);
});

test('照査①が厳しいときは、荷重倍率で U がちょうど 1 になる', () => {
  const i: CheckInput = { sy: 235, E: 200000, nu: 0.3, b: 200, t: 12, k: 0.43, slenderY: 40, slenderZ: 70, sc: 40, sbcy: 30, sbcz: 20, sbgy: 200 };
  const g = loadFactor(i);
  const at = check({ ...i, sc: i.sc * g, sbcy: i.sbcy * g, sbcz: i.sbcz * g });
  assert.ok(Math.abs(Math.max(at.U, at.u4) - 1) < 1e-6);
  assert.ok(g < 1 / check(i).U, '軸力とともに α が小さくなるので 1/U より小さい');
});

test('不正な入力は計算せず、理由を返す', () => {
  for (const p of [{ sy: 0 }, { t: -12 }, { sbgy: 0 }, { sc: -5 }, { b: NaN }, { E: Infinity }] as Partial<CheckInput>[]) {
    assert.ok(inputProblem({ ...base, ...p }), JSON.stringify(p));
    assert.ok(Number.isNaN(loadFactor({ ...base, ...p })));
  }
  assert.equal(inputProblem(base), null);
});

test('初期たわみなし(η = 0)の縁の応力の内訳は NaN にならない', () => {
  for (const lam of [0.5, 1, 1.2, 2]) {
    const s = Math.min(1, 1 / (lam * lam));
    const p = edgeParts(s, lam, 0);
    assert.equal(p.bend, 0);
    assert.equal(p.extra, 0);
  }
  const eta = etaFromImp(1, 1000, 200000 / 235);
  const s = perry(1, eta);
  const p = edgeParts(s, 1, eta);
  assert.ok(Math.abs(p.axial + p.bend + p.extra - 1) < 1e-9, '縁の応力はちょうど σy');
});

test('Winter の式は 1 を超えない(境界 R = 0.673 のすぐ上も)', () => {
  for (const R of [0.6, 0.673, 0.673000001, 0.6732, 0.7, 1, 2]) assert.ok(plateWinter(R) <= 1, `R=${R}`);
  assert.ok(Math.abs(plateWinter(1) - 0.78) < 1e-12);
});
