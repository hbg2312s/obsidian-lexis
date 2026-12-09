import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import test from "node:test";
import { build } from "esbuild";

async function load() {
  const result = await build({ entryPoints: ["src/concept-senses.ts"], bundle: true, write: false, format: "esm", platform: "node" });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
}

test("detects senses blocks only", async () => {
  const { isSensesSource } = await load();
  assert.equal(isSensesSource("senses\n[[a]]"), true);
  assert.equal(isSensesSource("  义项\n[[a]]"), true);
  assert.equal(isSensesSource("occ"), false);
  assert.equal(isSensesSource("curve"), false);
  assert.equal(isSensesSource(""), false);
});

test("parses links, labels, aliases and dedupes", async () => {
  const { parseSensesBlock } = await load();
  const source = [
    "senses",
    "[[概念A·尼采]] 尼采",
    "- [[概念A·海德格尔]] — 海德格尔",
    "[[概念A·柏拉图|柏拉图（理念论）]]",
    "[[概念A·尼采]] 重复应被忽略",
    "这不是链接",
    "",
  ].join("\n");
  const senses = parseSensesBlock(source);
  assert.deepEqual(senses, [
    { link: "概念A·尼采", label: "尼采" },
    { link: "概念A·海德格尔", label: "海德格尔" },
    { link: "概念A·柏拉图", label: "柏拉图（理念论）" },
  ]);
});

test("label falls back to link target and skips non-senses blocks", async () => {
  const { parseSensesBlock } = await load();
  assert.deepEqual(parseSensesBlock("senses\n[[概念A·康德]]"), [{ link: "概念A·康德", label: "概念A·康德" }]);
  assert.deepEqual(parseSensesBlock("occ\n[[a]]"), []);
  assert.deepEqual(parseSensesBlock("senses\n没有链接"), []);
});

test("senseLabel strips the concept prefix when present", async () => {
  const { senseLabel } = await load();
  assert.equal(senseLabel("概念A·尼采", "概念A"), "尼采");
  assert.equal(senseLabel("概念A-尼采", "概念A"), "尼采");
  assert.equal(senseLabel("概念A：尼采", "概念A"), "尼采");
  assert.equal(senseLabel("概念A（尼采）", "概念A"), "概念A（尼采）");
  assert.equal(senseLabel("尼采", "概念A"), "尼采");
  assert.equal(senseLabel("概念B·尼采", "概念A"), "概念B·尼采");
  assert.equal(senseLabel("概念A型", "概念A"), "概念A型");
  assert.equal(senseLabel("概念A·尼采", undefined), "概念A·尼采");
});

test("extracts the senses block out of a full note", async () => {
  const { extractSenses } = await load();
  const note = "# 概念A\n\n正文……\n\n```lexis\nsenses\n[[概念A·尼采]] 尼采\n[[概念A·海德格尔]] 海德格尔\n```\n\n更多正文";
  assert.deepEqual(extractSenses(note), [
    { link: "概念A·尼采", label: "尼采" },
    { link: "概念A·海德格尔", label: "海德格尔" },
  ]);
  assert.deepEqual(extractSenses("```lexis\nocc\n```"), []);
  assert.deepEqual(extractSenses("没有代码块"), []);
});

test("appendSenseToBlock creates or extends the senses block", async () => {
  const { appendSenseToBlock, parseSensesBlock, extractSenses } = await load();
  const appended = appendSenseToBlock("正文\n", "概念A·尼采", "尼采");
  assert.match(appended, /```lexis\nsenses\n\[\[概念A·尼采\]\] 尼采\n```/);
  assert.deepEqual(extractSenses(appended), [{ link: "概念A·尼采", label: "尼采" }]);

  const existing = "前言\n\n```lexis\nsenses\n[[概念A·尼采]] 尼采\n```\n后记";
  const grown = appendSenseToBlock(existing, "概念A·海德格尔", "海德格尔");
  assert.deepEqual(parseSensesBlock(grown.match(/```lexis[ \t]*\r?\n([\s\S]*?)```/)[1]), [
    { link: "概念A·尼采", label: "尼采" },
    { link: "概念A·海德格尔", label: "海德格尔" },
  ]);
  assert.match(grown, /^前言/);
  assert.match(grown, /后记$/);

  const dup = appendSenseToBlock(existing, "概念A·尼采", "尼采");
  assert.equal(dup, existing);
});
