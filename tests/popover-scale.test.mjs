import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import test from "node:test";
import { build } from "esbuild";

async function load() {
  const result = await build({ entryPoints: ["src/popover-scale.ts"], bundle: true, write: false, format: "esm", platform: "node" });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
}

test("normalizes popover scale into 0.7-1.4 with sane fallback", async () => {
  const { normalizePopoverScale, POPOVER_SCALE_MIN, POPOVER_SCALE_MAX } = await load();
  assert.equal(POPOVER_SCALE_MIN, 0.7);
  assert.equal(POPOVER_SCALE_MAX, 1.4);
  for (const v of [null, undefined, NaN, Infinity, "abc"]) assert.equal(normalizePopoverScale(v), 1);
  assert.equal(normalizePopoverScale(0.5), 0.7);
  assert.equal(normalizePopoverScale(2), 1.4);
  assert.equal(normalizePopoverScale(0.87), 0.87);
  assert.equal(normalizePopoverScale(0.873), 0.87);
});
