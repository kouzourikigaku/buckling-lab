import { test } from "node:test";
import assert from "node:assert/strict";
import { solveFrame } from "./frame.ts";

const near = (a: number, b: number, tol: number, msg: string) => assert.ok(Math.abs(a - b) < tol, `${msg}: ${a} ≠ ${b}`);

test("はりが剛なら、横に動く門形は 固定脚 β = 1・ピン脚 β = 2", () => {
  near(solveFrame({ base: "fix", braced: false, r: 1e4 }).beta, 1, 0.01, "fix");
  near(solveFrame({ base: "pin", braced: false, r: 1e4 }).beta, 2, 0.01, "pin");
});

test("横に止めた門形は、はりが剛なら 固定脚 β = 0.5・ピン脚 β ≒ 0.7", () => {
  near(solveFrame({ base: "fix", braced: true, r: 1e4 }).beta, 0.5, 0.01, "fix");
  near(solveFrame({ base: "pin", braced: true, r: 1e4 }).beta, 0.699, 0.01, "pin");
});

test("ピン脚の横揺れは x·tan x = 6r の解と一致する(r = 1 で β ≒ 2.33)", () => {
  // x tan x = 6 の解 x ≒ 1.3496、β = π/x
  near(solveFrame({ base: "pin", braced: false, r: 1 }).beta, Math.PI / 1.3496, 0.01, "r=1");
});

test("はりが柔らかくなるほど β は大きい", () => {
  const b = [0.1, 1, 10].map((r) => solveFrame({ base: "fix", braced: false, r }).beta);
  assert.ok(b[0] > b[1] && b[1] > b[2]);
});
