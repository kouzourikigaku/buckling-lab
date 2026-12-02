import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dohshiOld, withProduct, withSubstitution, ltbK, ltbLam, ltbRatio } from './curves.ts';

const near = (a: number, b: number, tol = 5e-4) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);

test('置き換えと掛け算: λ = 1、σcl/σy = 0.5 の試算', () => {
  near(dohshiOld(1), 0.564);
  near(withProduct(1, 0.5), 0.282);
  near(dohshiOld(Math.SQRT1_2), 0.7237);
  near(withSubstitution(1, 0.5), 0.3618);
  // 掛け算の方が約2割低い
  near(1 - withProduct(1, 0.5) / withSubstitution(1, 0.5), 0.2205, 1e-3);
});

test('補足 Q8 の仮定値(λ = 0.567、σcl/σy = 0.6)', () => {
  near(withProduct(0.567, 0.6) * 250, 120, 0.5);
  near(withSubstitution(0.567, 0.6) * 250, 130, 0.5);
});

test('掛け算は、どの λ でも置き換え以下。短い柱(λ ≦ 0.2)では同じ', () => {
  for (const q of [0.3, 0.5, 0.8, 1]) {
    for (let lam = 0; lam <= 3; lam += 0.01) assert.ok(withProduct(lam, q) <= withSubstitution(lam, q) + 1e-12);
    near(withProduct(0.2, q), withSubstitution(0.2, q), 1e-12);
  }
});

test('細長い柱: 置き換えはほとんど下がらず、掛け算は q 倍', () => {
  near(dohshiOld(2), 0.2095);
  near(withSubstitution(2, 0.5), 0.1803);
  near(withProduct(2, 0.5), 0.1048);
});

test('横倒れ: √2 で弾性の 1/λb² と接続し、SM400 の表の式 140 − 2.4(l/b − 4.5) に一致する', () => {
  near(ltbRatio(Math.SQRT2), 0.5, 1e-3);
  near(ltbK(2), 2);
  near(ltbK(4), Math.sqrt(5));
  // SM400(σy = 235)、K = 2: λb = 0.2 は l/b ≒ 4.6。安全率 1.7 で割ると 140 − 2.4(l/b − 4.5) と 5% 以内で同じ(表は数値を丸めてある)
  near(ltbLam(4.583, 2, 235), 0.2, 1e-3);
  for (const lb of [10, 20, 30]) {
    const sa = (235 * ltbRatio(ltbLam(lb, 2, 235))) / 1.7;
    const table = 140 - 2.4 * (lb - 4.5);
    assert.ok(Math.abs(sa / table - 1) < 0.05, `l/b=${lb}: ${sa} / ${table}`);
  }
});
