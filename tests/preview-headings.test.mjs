import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import test from "node:test";
import { build } from "esbuild";

async function loadHeadings() {
  const result = await build({ entryPoints: ["src/preview-headings.ts"], bundle: true, write: false, format: "esm", platform: "node" });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
}

test("keeps a parent heading whose content lives under deeper headings", async () => {
  const { dropEmptyHeadings } = await loadHeadings();
  const markdown = ["# 词", "", "## 释义", "", "### 名词", "一个东西", "", "## 例句", "> 例子"].join("\n");
  const output = dropEmptyHeadings(markdown);
  assert.match(output, /^## 释义$/m);
  assert.match(output, /^### 名词$/m);
  assert.match(output, /^## 例句$/m);
});

test("drops headings whose section is empty", async () => {
  const { dropEmptyHeadings } = await loadHeadings();
  const markdown = ["# 词", "", "## 备注", "", "## 例句", "> 例子"].join("\n");
  const output = dropEmptyHeadings(markdown);
  assert.doesNotMatch(output, /备注/);
  assert.match(output, /^## 例句$/m);
});

test("drops trailing headings with no body", async () => {
  const { dropEmptyHeadings } = await loadHeadings();
  const output = dropEmptyHeadings(["# 词", "正文", "", "## 未完"].join("\n"));
  assert.doesNotMatch(output, /未完/);
  assert.match(output, /正文/);
});

test("leaves headings inside fenced code untouched", async () => {
  const { dropEmptyHeadings } = await loadHeadings();
  const markdown = ["# 词", "", "```", "## 代码里的标题", "```"].join("\n");
  const output = dropEmptyHeadings(markdown);
  assert.match(output, /## 代码里的标题/);
});

test("collapses the blank lines left behind", async () => {
  const { dropEmptyHeadings } = await loadHeadings();
  const output = dropEmptyHeadings(["# 词", "", "## 空", "", "## 例句", "> 例子"].join("\n"));
  assert.doesNotMatch(output, /\n{3,}/);
  assert.equal(output, ["# 词", "", "## 例句", "> 例子"].join("\n"));
});

test("keeps a heading when body text follows it", async () => {
  const { dropEmptyHeadings } = await loadHeadings();
  const output = dropEmptyHeadings(["# 词", "", "## 空", "", "正文"].join("\n"));
  assert.match(output, /^## 空$/m);
});