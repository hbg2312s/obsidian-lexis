import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import test from "node:test";
import { build } from "esbuild";

async function loadProfiles() {
  const result = await build({ entryPoints: ["src/highlight-profiles.ts"], bundle: true, write: false, format: "esm", platform: "node" });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
}

const dictionaries = () => [
  { id: "dictionary-a", folder: "词库/英语", highlight: true },
  { id: "dictionary-b", folder: "词库/日语", highlight: false },
  { folder: "词库/旧数据" },
];

test("captures dictionaries that are not explicitly hidden", async () => {
  const { captureProfile } = await loadProfiles();
  const profile = captureProfile(dictionaries(), "p1", "英语");
  assert.deepEqual(profile.enabled, ["dictionary-a", "词库/旧数据"]);
});

test("applies a profile by switching every dictionary on or off", async () => {
  const { applyProfile } = await loadProfiles();
  const dicts = dictionaries();
  applyProfile({ id: "p2", name: "日语", enabled: ["dictionary-b"] }, dicts);
  assert.deepEqual(dicts.map((dictionary) => dictionary.highlight), [false, true, false]);
});

test("uses the folder path as the key for legacy rows without an id", async () => {
  const { applyProfile } = await loadProfiles();
  const dicts = dictionaries();
  applyProfile({ id: "p3", name: "旧", enabled: ["词库/旧数据"] }, dicts);
  assert.equal(dicts[2].highlight, true);
  assert.equal(dicts[0].highlight, false);
});

test("finds a profile by id and tolerates an unknown id", async () => {
  const { findProfile } = await loadProfiles();
  const profiles = [{ id: "p1", name: "一", enabled: [] }];
  assert.equal(findProfile(profiles, "p1")?.name, "一");
  assert.equal(findProfile(profiles, "missing"), null);
  assert.equal(findProfile(profiles, ""), null);
});

test("cycles through all dictionaries and every saved mode", async () => {
  const { nextProfileId } = await loadProfiles();
  const profiles = [{ id: "p1", name: "一", enabled: [] }, { id: "p2", name: "二", enabled: [] }];
  assert.equal(nextProfileId(profiles, ""), "p1");
  assert.equal(nextProfileId(profiles, "p1"), "p2");
  assert.equal(nextProfileId(profiles, "p2"), "");
  assert.equal(nextProfileId([], ""), "");
});

test("enabledKeys mirrors captureProfile's keys", async () => {
  const { enabledKeys, captureProfile } = await loadProfiles();
  const dicts = dictionaries();
  assert.deepEqual(enabledKeys(dicts), ["dictionary-a", "词库/旧数据"]);
  assert.deepEqual(captureProfile(dicts, "p", "n").enabled, enabledKeys(dicts));
});

test("profileMatches flags edits after a mode was applied", async () => {
  const { profileMatches } = await loadProfiles();
  const profile = { id: "p", name: "中文", enabled: ["dictionary-a"] };
  assert.equal(profileMatches(profile, ["dictionary-a"]), true);
  assert.equal(profileMatches(profile, ["dictionary-a", "dictionary-b"]), false);
  assert.equal(profileMatches(profile, []), false);
  assert.equal(profileMatches(profile, ["dictionary-b"]), false);
});

test("a folder profile applies to its folder and subfolders", async () => {
  const { profileForFolder } = await loadProfiles();
  const profiles = [
    { id: "cn", name: "中文", enabled: ["dictionary-a"], folders: ["语料/中文"] },
    { id: "jp", name: "日语", enabled: ["dictionary-b"], folders: ["语料/日语"] },
  ];
  assert.equal(profileForFolder(profiles, "语料/中文/阅读.md")?.id, "cn");
  assert.equal(profileForFolder(profiles, "语料/日语/a.md")?.id, "jp");
  assert.equal(profileForFolder(profiles, "别处/a.md"), null);
  assert.equal(profileForFolder(profiles, ""), null);
});

test("the longest matching folder wins", async () => {
  const { profileForFolder } = await loadProfiles();
  const profiles = [
    { id: "wide", name: "宽", enabled: [], folders: ["语料"] },
    { id: "narrow", name: "窄", enabled: [], folders: ["语料/中文"] },
  ];
  assert.equal(profileForFolder(profiles, "语料/中文/x.md")?.id, "narrow");
  assert.equal(profileForFolder(profiles, "语料/日语/x.md")?.id, "wide");
});

test("effectiveProfile prefers folders and falls back to the manual mode", async () => {
  const { effectiveProfile } = await loadProfiles();
  const profiles = [{ id: "auto", name: "自动", enabled: [], folders: ["语料"] }, { id: "manual", name: "手动", enabled: [] }];
  assert.equal(effectiveProfile(profiles, "manual", "语料/a.md")?.id, "auto");
  assert.equal(effectiveProfile(profiles, "manual", "别处/a.md")?.id, "manual");
  assert.equal(effectiveProfile(profiles, "", "别处/a.md"), null);
});