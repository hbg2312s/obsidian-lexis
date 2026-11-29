import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

const bundle = await build({
  entryPoints: ["src/selection-pill-order.ts"],
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
});
const moduleUrl = `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`;
const { SELECTION_PILL_ORDERS, selectionPillActions, normalizePillActions } = await import(moduleUrl);

test("selection pill exposes all six action orders", () => {
  assert.equal(SELECTION_PILL_ORDERS.length, 6);
  for (const order of SELECTION_PILL_ORDERS) {
    const actions = selectionPillActions(order);
    assert.equal(actions.join("-"), order);
    assert.deepEqual(new Set(actions), new Set(["add", "dictionary", "alias"]));
  }
});

test("selection pill falls back to the original order", () => {
  assert.deepEqual(selectionPillActions(undefined), ["add", "dictionary", "alias"]);
});

test("custom pill actions keep their order and accept lookup", () => {
  assert.deepEqual(normalizePillActions(["lookup", "add"]), ["lookup", "add"]);
  assert.deepEqual(normalizePillActions(["add", "add", "alias"]), ["add", "alias"]);
});

test("an explicitly empty list disables every pill button", () => {
  assert.deepEqual(normalizePillActions([]), []);
});

test("unknown or malformed entries are dropped, missing lists fall back to the legacy order", () => {
  assert.deepEqual(normalizePillActions(["add", "nope", 3, null]), ["add"]);
  assert.deepEqual(normalizePillActions(undefined, "alias-add-dictionary"), ["alias", "add", "dictionary"]);
  assert.deepEqual(normalizePillActions("add-lookup", "alias-add-dictionary"), ["alias", "add", "dictionary"]);
});
