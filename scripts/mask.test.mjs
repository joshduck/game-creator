import assert from "node:assert/strict";
import test from "node:test";
import { raster, rectangles } from "../src/editor/mask.ts";
import { diamond } from "../src/editor/quad.ts";

test("empty and solid masks stay cheap at maximum resolution", () => {
  assert.deepEqual(rectangles(Array(128).fill("0".repeat(128))), []);
  assert.deepEqual(rectangles(raster(128, 128)), [
    [
      [0, 0],
      [128, 0],
      [128, 128],
      [0, 128],
    ],
  ]);
});

test("every 3 by 3 mask survives decomposition without overlapping pixels", () => {
  for (let pattern = 0; pattern < 512; pattern++) {
    const rows = pattern.toString(2).padStart(9, "0").match(/.../g);
    const bitmap = Array(9).fill(0);
    for (const [[left, top], , [right, bottom]] of rectangles(rows)) {
      for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) bitmap[y * 3 + x]++;
    }
    assert.equal(bitmap.join(""), rows.join(""));
  }
  assert.deepEqual(raster(3, 3, diamond(3, 3)), ["010", "111", "010"]);
});
