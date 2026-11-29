import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import test from "node:test";
import { build } from "esbuild";

async function loadTarget() {
  const result = await build({ entryPoints: ["src/lookup-target.ts"], bundle: true, write: false, format: "esm", platform: "node" });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
}

test("trims a selected term and keeps it verbatim", async () => {
  const { cleanLookupText } = await loadTarget();
  assert.equal(cleanLookupText("  FSRS\u00a0 "), "FSRS");
});

test("accepts a Chinese term", async () => {
  const { cleanLookupText } = await loadTarget();
  assert.equal(cleanLookupText("间隔重复"), "间隔重复");
});

test("rejects multi-line selections", async () => {
  const { cleanLookupText } = await loadTarget();
  assert.equal(cleanLookupText("间隔重复\nFSRS"), "");
});

test("rejects selections longer than the limit", async () => {
  const { cleanLookupText } = await loadTarget();
  assert.equal(cleanLookupText("a".repeat(61)), "");
  assert.equal(cleanLookupText("a".repeat(60)), "a".repeat(60));
});

test("rejects punctuation-only selections", async () => {
  const { cleanLookupText } = await loadTarget();
  assert.equal(cleanLookupText(" -- "), "");
  assert.equal(cleanLookupText(""), "");
});