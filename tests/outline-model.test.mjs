import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import test from "node:test";
import { build } from "esbuild";

async function loadOutline() {
  const result = await build({ entryPoints: ["src/outline-model.ts"], bundle: true, write: false, format: "esm", platform: "node" });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
}

const headings = (...items) => items.map(([level, text]) => ({ level, text }));

test("shows every heading in order when there is no marker", async () => {
  const { collectOutline } = await loadOutline();
  const nodes = collectOutline(headings([2, "释义"], [3, "名词"], [2, "例句"], [3, "名词"]));
  assert.deepEqual(nodes.map((node) => [node.level, node.text, node.marked]), [
    [2, "释义", false], [3, "名词", false], [2, "例句", false], [3, "名词", false],
  ]);
  assert.deepEqual(nodes.map((node) => node.sourceIndex), [0, 1, 2, 3]);
});

test("keeps only marked headings once any marker appears", async () => {
  const { collectOutline } = await loadOutline();
  const nodes = collectOutline(headings([2, "释义"], [3, "名词"], [2, "例句 {outline}"], [3, "用法 {outline}"]));
  assert.deepEqual(nodes.map((node) => node.text), ["例句", "用法"]);
});

test("uses the display name from {outline: 名} and strips the marker", async () => {
  const { collectOutline } = await loadOutline();
  const nodes = collectOutline(headings([2, "康德 {outline: 老康}"], [2, "黑格尔"]));
  assert.deepEqual(nodes.map((node) => node.text), ["老康"]);
  assert.equal(nodes[0].marked, true);
});

test("respects the level range and skips H1 by default", async () => {
  const { collectOutline } = await loadOutline();
  const entries = headings([1, "词条"], [2, "释义"], [3, "名词"], [4, "细节"]);
  assert.deepEqual(collectOutline(entries).map((node) => node.text), ["释义", "名词"]);
  assert.deepEqual(collectOutline(entries, { maxLevel: 4 }).map((node) => node.text), ["释义", "名词", "细节"]);
});

test("a marker outside the level range does not hide the rest", async () => {
  const { collectOutline } = await loadOutline();
  const nodes = collectOutline(headings([1, "词条 {outline}"], [2, "释义"], [2, "例句"]));
  assert.deepEqual(nodes.map((node) => node.text), ["释义", "例句"]);
});

test("a marker that is not at the end of the line is ordinary text", async () => {
  const { parseOutlineMarker, stripOutlineMarker } = await loadOutline();
  assert.deepEqual(parseOutlineMarker("康德 {outline} 与黑格尔"), { marked: false });
  assert.equal(stripOutlineMarker("康德 {outline} 与黑格尔"), "康德 {outline} 与黑格尔");
});

test("toggles a marker on and off without disturbing the heading text", async () => {
  const { toggleOutlineMarker, setOutlineMarker } = await loadOutline();
  assert.equal(toggleOutlineMarker("## 康德"), "## 康德 {outline}");
  assert.equal(toggleOutlineMarker("## 康德 {outline}"), "## 康德");
  assert.equal(setOutlineMarker("## 康德 {outline}", "老康"), "## 康德 {outline: 老康}");
  assert.equal(toggleOutlineMarker("## 康德 {outline: 老康}"), "## 康德");
});

test("accepts marker info preserved after the marker was stripped from the text", async () => {
  const { collectOutline } = await loadOutline();
  const nodes = collectOutline([
    { level: 2, text: "释义" },
    { level: 2, text: "康德", marked: true, label: "老康" },
    { level: 3, text: "用法", marked: true },
  ]);
  assert.deepEqual(nodes.map((node) => node.text), ["老康", "用法"]);
});

test("preserves trailing Obsidian block ids when toggling markers", async () => {
  const { parseOutlineMarker, stripOutlineMarker, setOutlineMarker, toggleOutlineMarker } = await loadOutline();
  assert.equal(toggleOutlineMarker("## 要点 ^key-point"), "## 要点 {outline} ^key-point");
  assert.deepEqual(parseOutlineMarker("## 要点 {outline: 重点} ^key-point"), { marked: true, label: "重点" });
  assert.equal(stripOutlineMarker("## 要点 {outline: 重点} ^key-point"), "## 要点 ^key-point");
  assert.equal(setOutlineMarker("## 要点 ^key-point", "重点"), "## 要点 {outline: 重点} ^key-point");
  assert.equal(toggleOutlineMarker("## 要点 {outline} ^key-point"), "## 要点 ^key-point");
});

test("empty headings never become nodes", async () => {
  const { collectOutline } = await loadOutline();
  assert.deepEqual(collectOutline(headings([2, "  "], [2, "释义"])).map((node) => node.text), ["释义"]);
});
