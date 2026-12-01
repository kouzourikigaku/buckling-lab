import { test } from "node:test";
import assert from "node:assert/strict";
import {
  C_PLATE,
  combinedCheck,
  impliedSafety,
  kShear,
  minThickness,
  sigmaCrBend,
  spacingCheck,
  tauCr,
} from "./web.ts";

const close = (a: number, b: number, d: number) =>
  assert.ok(Math.abs(a - b) < 0.5 * 10 ** -d, `${a} ≠ ${b}`);

// 腹板のパネル
test("せん断の座屈係数は a = b で 9.34、a の両側でつながる", () => {
  close(kShear(1000, 1000), 9.34, 2);
  close(kShear(1001, 1000), kShear(999, 1000), 1);
  close(kShear(1e9, 1000), 5.34, 2);
});
test("a < b のせん断は、短い辺 a で測った式と同じ", () => {
  const a = 600;
  const b = 1000;
  const t = 10;
  const byA = (5.34 + 4 * (a / b) ** 2) * C_PLATE * (t / a) ** 2;
  close(tauCr(a, b, t), byA, 6);
});
test("曲げの座屈応力は一様な圧縮の 23.9/4 倍", () => {
  close(sigmaCrBend(1000, 10) / sigmaCrBend(1000, 10, 4), 23.9 / 4, 6);
});

// 道示 H24 II 11.4.3(2) 垂直補剛材の間隔
test("係数の数値的な対応: 水平補剛材のないときの分母は、k = 23.9・5.34・4 を約 1.25 で割った値になる(制定の根拠をテストするものではない)", () => {
  const s = impliedSafety();
  for (const v of [s.bend, s.shearA, s.shearB])
    assert.ok(Math.abs(v - 1.25) < 0.02);
});
test("式の値: b/t = 100 なら (b/100t)⁴ = 1", () => {
  const r = spacingCheck(345, 0, 1500, 1500, 15, 0);
  close(r.value, 1, 6);
  // a/b ≦ 1 は 58 + 77 (b/a)²
  close(spacingCheck(0, 1, 1000, 1500, 15, 0).tDen, 58 + 77 * 1.5 ** 2, 6);
});
test("1段の境は a/b = 0.80、2段は 0.64", () => {
  close(
    spacingCheck(0, 1, 810, 1000, 10, 1).tDen,
    120 + 58 * (1000 / 810) ** 2,
    6,
  );
  close(
    spacingCheck(0, 1, 790, 1000, 10, 1).tDen,
    90 + 77 * (1000 / 790) ** 2,
    6,
  );
  close(
    spacingCheck(0, 1, 630, 1000, 10, 2).tDen,
    140 + 77 * (1000 / 630) ** 2,
    6,
  );
});

// 道示 H24 の表と合成応力度
test("最小腹板厚", () => {
  close(minThickness(1520, "SM400", 0), 10, 6);
  close(minThickness(2940, "SM490Y", 2), 10, 6);
});
test("合成応力度は、両方が 45% を超えるときだけ 1.2 と比べる", () => {
  assert.equal(combinedCheck(200, 100, 210, 120).applies, true);
  assert.equal(combinedCheck(200, 100, 210, 120).ok, false);
  assert.equal(combinedCheck(200, 50, 210, 120).applies, false);
  assert.equal(combinedCheck(200, 50, 210, 120).ok, true);
});
