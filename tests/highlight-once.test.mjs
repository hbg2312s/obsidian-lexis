import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import test from "node:test";
import { build } from "esbuild";

async function loadOnce() {
  const result = await build({ entryPoints: ["src/highlight-once.ts"], bundle: true, write: false, format: "esm", platform: "node" });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
}

const resolve = (value) => value.toLowerCase();

test("records the first offset of every key", async () => {
  const { firstMatchOffsets } = await loadOnce();
  const offsets = firstMatchOffsets("A then a then B", "(a|b)", resolve);
  assert.equal(offsets.get("a"), 0);
  assert.equal(offsets.get("b"), 14);
  assert.equal(offsets.size, 2);
});

test("returns an empty map without text or pattern", async () => {
  const { firstMatchOffsets } = await loadOnce();
  assert.equal(firstMatchOffsets("", "(a)", resolve).size, 0);
  assert.equal(firstMatchOffsets("abc", null, resolve).size, 0);
});

test("keeps working with CJK terms and mixed aliases", async () => {
  const { firstMatchOffsets } = await loadOnce();
  const offsets = firstMatchOffsets("先讲间隔重复，再讲 FSRS，最后回到间隔重复。", "(间隔重复|FSRS)", resolve);
  assert.equal(offsets.get("间隔重复"), 2);
  assert.equal(offsets.get("fsrs"), 10);
});

test("advances on zero-length matches instead of looping", async () => {
  const { firstMatchOffsets } = await loadOnce();
  const offsets = firstMatchOffsets("abc", "x*", resolve);
  assert.equal(offsets.size, 0);
});