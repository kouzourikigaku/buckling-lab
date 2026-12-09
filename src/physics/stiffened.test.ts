import { test } from "node:test";
import assert from "node:assert/strict";
import { gammaReq, kF, kR, paramR, stiffenedStrength } from "./stiffened.ts";

test("パネルの座屈係数は 4n²", () => {
  assert.equal(kR(1), 4);
  assert.equal(kR(3), 36);
});

test("必要剛比のとき、全体の座屈係数がパネルの座屈係数と一致する", () => {
  for (const [alpha, n, dl] of [[0.5, 3, 0.05], [1, 4, 0.08], [3, 2, 0.1]] as const) {
    const g = gammaReq(alpha, n, dl);
    assert.ok(Math.abs(kF(alpha, n, g, dl) - kR(n)) < 1e-6 * kR(n), `${alpha} ${n} ${dl}`);
  }
});

test("耐荷力の線は R = 0.5・1.0 でつながる", () => {
  assert.equal(stiffenedStrength(0.5), 1);
  assert.ok(Math.abs(stiffenedStrength(1) - 0.5) < 1e-12);
  assert.ok(Math.abs(stiffenedStrength(1.0000001) - 0.5) < 1e-6);
});

test("パネルの R は、幅 b/n の板の R と同じ", () => {
  // 全幅 b、n パネル、k = 4n² → 幅 b/n・k = 4 と同じ
  assert.ok(Math.abs(paramR(120, kR(3), 355) - paramR(40, 4, 355)) < 1e-12);
});
