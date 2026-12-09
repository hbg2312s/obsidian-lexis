import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

const result = await build({ entryPoints: ["src/settings-modifiers.ts"], bundle: true, write: false, format: "esm", platform: "node" });
const mod = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
const {
  NON_RESETTABLE_KEYS, sameSettingValue, isResettableKey, configKeys,
  keysModified, modifiedKeys, resetKeys, createSettingsReadCapture, groupSectionKeysByPage,
} = mod;

test("sameSettingValue compares primitives and plain structures", () => {
  assert.equal(sameSettingValue(1, 1), true);
  assert.equal(sameSettingValue(1, 2), false);
  assert.equal(sameSettingValue("", undefined), false);
  assert.equal(sameSettingValue(true, true), true);
  assert.equal(sameSettingValue([1, 2], [1, 2]), true);
  assert.equal(sameSettingValue([1, 2], [2, 1]), false);
  assert.equal(sameSettingValue({ a: 1 }, { a: 1 }), true);
  assert.equal(sameSettingValue({ a: 1 }, { a: 2 }), false);
});

test("data and state keys are never resettable, real config keys are", () => {
  assert.equal(isResettableKey("hoverFeedback"), true);
  assert.equal(isResettableKey("popoverScale"), true);
  assert.equal(isResettableKey("reviewLog"), false);
  assert.equal(isResettableKey("highlightProfiles"), false);
  assert.equal(isResettableKey("bridgeToken"), false);
  assert.equal(isResettableKey("dataFolder"), false);
  assert.equal(isResettableKey("notARealKey"), false);
  assert.equal(NON_RESETTABLE_KEYS.has("reviewHistory"), true);
});

test("configKeys dedupes and drops non-config keys", () => {
  assert.deepEqual(configKeys(["hoverFeedback", "reviewLog", "hoverFeedback", "nope", "hoverFeedbackDays"]),
    ["hoverFeedback", "hoverFeedbackDays"]);
});

test("modified detection and reset only touch resettable keys", () => {
  const settings = { hoverFeedback: true, hoverFeedbackDays: 3, reviewLog: { keep: 1 } };
  assert.equal(keysModified(settings, ["hoverFeedback", "hoverFeedbackDays"]), false);
  settings.hoverFeedback = false;
  settings.reviewLog = { changed: 2 };
  assert.equal(keysModified(settings, ["hoverFeedback", "hoverFeedbackDays"]), true);
  assert.deepEqual(modifiedKeys(settings, ["hoverFeedback", "hoverFeedbackDays", "reviewLog"]), ["hoverFeedback"]);
  const changed = resetKeys(settings, ["hoverFeedback", "reviewLog"]);
  assert.deepEqual(changed, ["hoverFeedback"]);
  assert.equal(settings.hoverFeedback, true);
  assert.deepEqual(settings.reviewLog, { changed: 2 }, "review data must not be reset");
});

test("read capture attributes reads to the active section and passes writes through", () => {
  const target = { alpha: 1, beta: 2 };
  const capture = createSettingsReadCapture(target);
  capture.begin("sec-a");
  void capture.proxy.alpha;
  capture.proxy.beta = 9;
  capture.end();
  void capture.proxy.alpha;
  capture.begin("sec-b");
  void capture.proxy.beta;
  capture.end();
  assert.deepEqual([...(capture.reads.get("sec-a") || [])], ["alpha"]);
  assert.deepEqual([...(capture.reads.get("sec-b") || [])], ["beta"]);
  assert.equal(target.beta, 9, "writes fall through to the real target");
});

test("section reads group into page reads", () => {
  const reads = new Map([
    ["highlight", new Set(["highlightStyle", "reviewLog"])],
    ["vocabulary-rules", new Set(["hoverFeedback"])],
    ["bridge", new Set(["bridgeEnabled"])],
  ]);
  const page = groupSectionKeysByPage(reads, (key) => key === "vocabulary-rules" ? "rules" : key === "bridge" ? "integrations" : key);
  assert.deepEqual([...page.get("highlight")].sort(), ["highlightStyle", "reviewLog"]);
  assert.deepEqual([...page.get("rules")], ["hoverFeedback"]);
  assert.deepEqual([...page.get("integrations")], ["bridgeEnabled"]);
});
