import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import test from "node:test";
import { build } from "esbuild";

async function loadDuplicates() {
  const result = await build({ entryPoints: ["src/duplicate-titles.ts"], bundle: true, write: false, format: "esm", platform: "node" });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
}

test("groups identical titles regardless of case and width", async () => {
  const { groupDuplicateTitles } = await loadDuplicates();
  const groups = groupDuplicateTitles([
    { path: "词语/间隔重复.md", basename: "间隔重复" },
    { path: "旧库/间隔重复.md", basename: "间隔重复" },
    { path: "词语/FSRS.md", basename: "FSRS" },
    { path: "旧库/fsrs.md", basename: "fsrs" },
    { path: "单独.md", basename: "单独" },
  ]);
  assert.equal(groups.length, 2);
  const fsrs = groups.find((group) => group.title === "FSRS");
  assert.ok(fsrs);
  assert.deepEqual(fsrs.files.map((file) => file.path).sort(), ["旧库/fsrs.md", "词语/FSRS.md"].sort());
  const chinese = groups.find((group) => group.title === "间隔重复");
  assert.ok(chinese);
  assert.equal(chinese.files.length, 2);
});

test("returns nothing when every title is unique or blank", async () => {
  const { groupDuplicateTitles } = await loadDuplicates();
  assert.deepEqual(groupDuplicateTitles([
    { path: "a/一.md", basename: "一" },
    { path: "a/二.md", basename: "二" },
    { path: "a/ .md", basename: "  " },
  ]), []);
});