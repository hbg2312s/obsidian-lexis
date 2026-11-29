import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import test from "node:test";
import { build } from "esbuild";

async function loadState() {
  const result = await build({ entryPoints: ["src/note-ignore-state.ts"], bundle: true, write: false, format: "esm", platform: "node" });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
}

test("accepts the boolean and numeric forms Obsidian may store", async () => {
  const { isIgnoredValue } = await loadState();
  assert.equal(isIgnoredValue(true), true);
  assert.equal(isIgnoredValue(1), true);
});

test("accepts common string spellings case-insensitively", async () => {
  const { isIgnoredValue } = await loadState();
  for (const value of ["true", "TRUE", " yes ", "1"]) assert.equal(isIgnoredValue(value), true);
});

test("rejects everything else", async () => {
  const { isIgnoredValue } = await loadState();
  for (const value of [false, 0, null, undefined, "no", "false", 2, {}]) assert.equal(isIgnoredValue(value), false);
});