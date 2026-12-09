import { test } from "node:test";
import assert from "node:assert/strict";
import { bearingStiffener } from "./bearing.ts";

const base = { h: 2000, tw: 11, bs: 200, ts: 19, sy: 235, P: 1500 };

test("有効断面は補剛材 + 腹板 24tw", () => {
  const v = bearingStiffener(base);
  assert.equal(v.As, 2 * 200 * 19);
  assert.equal(v.Ae, 2 * 200 * 19 + 24 * 11 * 11);
  assert.equal(v.capped, false);
});

test("有効断面は補剛材の断面積の 1.7 倍まで", () => {
  const v = bearingStiffener({ ...base, bs: 60, ts: 6, tw: 16 });
  assert.ok(Math.abs(v.Ae - 1.7 * v.As) < 1e-9);
  assert.equal(v.capped, true);
});

test("有効座屈長は桁高の 1/2、厚い補剛材ほど λ が小さい", () => {
  const a = bearingStiffener(base);
  assert.equal(a.le, 1000);
  assert.ok(bearingStiffener({ ...base, bs: 260 }).lam < a.lam);
});

test("寸法の決まり", () => {
  const v = bearingStiffener(base);
  assert.ok(Math.abs(v.bsMin - (2000 / 30 + 50)) < 1e-9);
  assert.ok(Math.abs(v.tsMin - 200 / 13) < 1e-9);
});
