import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import katex from 'katex';
import { tagSymbols } from './symbols.ts';

/** 画面の式(String.raw`…`)を全部、記号の印を付けて描いてみる。書き方の誤りがあると、赤い英字のまま画面に出る */
test('画面の式が、すべて描ける', () => {
  const src = join(import.meta.dirname, '..');
  const files = (readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx'));
  let n = 0;
  for (const f of files) {
    for (const [, raw] of readFileSync(join(src, f), 'utf8').matchAll(/String\.raw`([^`]*)`/g)) {
      const tex = raw.replace(/\$\{[^{}]*\}/g, 'x');
      if (/\$\{/.test(tex)) continue;
      n++;
      assert.doesNotThrow(() => katex.renderToString(tagSymbols(tex), { throwOnError: true, strict: false, trust: true }), `${f}: ${tex}`);
    }
  }
  assert.ok(n > 80, `式の数 ${n}`);
});

test('行間の指定の pt を、板厚 t と取り違えない', () => {
  assert.equal(tagSymbols(String.raw`\\[4pt]`), String.raw`\\[4pt]`);
});
