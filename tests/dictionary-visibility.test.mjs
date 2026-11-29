import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import test from "node:test";
import { build } from "esbuild";

async function loadVisibility() {
  const result = await build({ entryPoints: ["src/dictionary-visibility.ts"], bundle: true, write: false, format: "esm", platform: "node" });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
}

test("no rule means visible everywhere", async () => {
  const { dictionaryVisibleIn } = await loadVisibility();
  assert.equal(dictionaryVisibleIn({}, "笔记/任意.md"), true);
});

test("an empty path never hides anything", async () => {
  const { dictionaryVisibleIn } = await loadVisibility();
  assert.equal(dictionaryVisibleIn({ showIn: ["英语"] }, ""), true);
  assert.equal(dictionaryVisibleIn({ hideIn: ["英语"] }, null), true);
});

test("showIn limits the dictionary to those folders and their children", async () => {
  const { dictionaryVisibleIn } = await loadVisibility();
  const rule = { showIn: ["英语"] };
  assert.equal(dictionaryVisibleIn(rule, "英语/阅读/a.md"), true);
  assert.equal(dictionaryVisibleIn(rule, "英语/a.md"), true);
  assert.equal(dictionaryVisibleIn(rule, "英语笔记/a.md"), false);
  assert.equal(dictionaryVisibleIn(rule, "日语/a.md"), false);
});

test("hideIn wins over showIn", async () => {
  const { dictionaryVisibleIn } = await loadVisibility();
  const rule = { showIn: ["英语"], hideIn: ["英语/归档"] };
  assert.equal(dictionaryVisibleIn(rule, "英语/正文.md"), true);
  assert.equal(dictionaryVisibleIn(rule, "英语/归档/旧.md"), false);
});

test("normalizes backslashes and surrounding slashes", async () => {
  const { dictionaryVisibleIn } = await loadVisibility();
  assert.equal(dictionaryVisibleIn({ showIn: ["英语/"] }, "英语\\a.md"), true);
  assert.equal(dictionaryVisibleIn({ hideIn: ["/英语/"] }, "英语/a.md"), false);
});