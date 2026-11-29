// Measure the CPU-side hot paths of Lexis against a real vault.
// Usage: node scripts/perf.mjs "F:\path\to\vault"
// Prints: dictionary size, matcher build time, scan time per note, once-per-note cost.

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";

async function loadModule(entry) {
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    logLevel: "silent",
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
}

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) out.push(full);
  }
  return out;
}

function aliasesOf(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!match) return [];
  const lines = match[1].split(/\r?\n/);
  const aliases = [];
  let inAliases = false;
  for (const line of lines) {
    if (/^aliases\s*:/.test(line)) {
      const inline = line.replace(/^aliases\s*:/, "").trim();
      if (inline.startsWith("[")) {
        aliases.push(...inline.replace(/^\[|\]$/g, "").split(",").map((item) => item.trim().replace(/^["']|["']$/g, "")).filter(Boolean));
        inAliases = false;
      } else {
        inAliases = !inline;
        if (inline) aliases.push(inline.replace(/^["']|["']$/g, ""));
      }
      continue;
    }
    if (!inAliases) continue;
    const item = /^\s*-\s*(.+)$/.exec(line);
    if (item) aliases.push(item[1].trim().replace(/^["']|["']$/g, ""));
    else if (line.trim()) inAliases = false;
  }
  return aliases;
}

function percentile(values, ratio) {
  if (!values.length) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))];
}

const vault = process.argv[2];
if (!vault) {
  console.error("usage: node scripts/perf.mjs <vault-path>");
  process.exit(1);
}
const pluginData = path.join(vault, ".obsidian", "plugins", "lexis", "data.json");
const settings = JSON.parse(readFileSync(pluginData, "utf8"));
const folders = [];
for (const dictionary of settings.dicts || []) {
  for (const source of dictionary.sources || []) {
    if (source.kind === "folder" && source.value) folders.push(source.value);
  }
  if (dictionary.folder) folders.push(dictionary.folder);
}

const { boundedSource } = await loadModule("src/match-text.ts");
const { firstMatchOffsets } = await loadModule("src/highlight-once.ts");
const { groupDuplicateTitles } = await loadModule("src/duplicate-titles.ts");

const dictionaryFiles = [];
for (const folder of [...new Set(folders)]) {
  for (const file of walk(path.join(vault, folder))) dictionaryFiles.push(file);
}

const keys = new Set();
const dictionaryTitles = [];
for (const file of dictionaryFiles) {
  const basename = path.basename(file, path.extname(file));
  dictionaryTitles.push({ path: path.relative(vault, file).replace(/\\/g, "/"), basename });
  const text = readFileSync(file, "utf8");
  for (const value of [basename, ...aliasesOf(text)]) {
    const key = value.trim().toLowerCase();
    if (!key) continue;
    if (key.length < 2 && ![...key].some((character) => (character.codePointAt(0) || 0) > 127)) continue;
    keys.add(key);
  }
}

const startedAt = performance.now();
const pattern = [...keys].map(boundedSource).join("|");
const buildMs = performance.now() - startedAt;

const dictionarySet = new Set(dictionaryFiles.map((file) => path.resolve(file)));
const notes = walk(vault).filter((file) => !dictionarySet.has(path.resolve(file)));

const scanDurations = [];
const onceDurations = [];
const slowest = [];
let matches = 0;
for (const file of notes) {
  const text = readFileSync(file, "utf8");
  const scanStart = performance.now();
  const regex = new RegExp(pattern, "gi");
  let match;
  let count = 0;
  while ((match = regex.exec(text))) {
    count++;
    if (match[0].length === 0) regex.lastIndex++;
  }
  const scanMs = performance.now() - scanStart;
  scanDurations.push(scanMs);
  matches += count;

  const onceStart = performance.now();
  firstMatchOffsets(text, pattern, (value) => value.toLowerCase());
  const onceMs = performance.now() - onceStart;
  onceDurations.push(onceMs);
  slowest.push({ path: path.relative(vault, file).replace(/\\/g, "/"), kb: Math.round(text.length / 1024), scanMs: Number(scanMs.toFixed(2)), onceMs: Number(onceMs.toFixed(2)) });
}
slowest.sort((left, right) => right.onceMs - left.onceMs);

const summary = {
  vault: path.basename(vault),
  dictionaryFiles: dictionaryFiles.length,
  keys: keys.size,
  patternChars: pattern.length,
  matcherBuildMs: Math.round(buildMs),
  notesScanned: notes.length,
  noteBytes: notes.reduce((sum, file) => sum + statSync(file).size, 0),
  totalMatches: matches,
  scan: {
    totalMs: Math.round(scanDurations.reduce((sum, value) => sum + value, 0)),
    avgMs: Number((scanDurations.reduce((sum, value) => sum + value, 0) / Math.max(1, scanDurations.length)).toFixed(2)),
    p95Ms: Number(percentile(scanDurations, 0.95).toFixed(2)),
    maxMs: Number(Math.max(...scanDurations).toFixed(2)),
  },
  oncePerNote: {
    totalMs: Math.round(onceDurations.reduce((sum, value) => sum + value, 0)),
    avgMs: Number((onceDurations.reduce((sum, value) => sum + value, 0) / Math.max(1, onceDurations.length)).toFixed(2)),
    p95Ms: Number(percentile(onceDurations, 0.95).toFixed(2)),
    maxMs: Number(Math.max(...onceDurations).toFixed(2)),
  },
  duplicates: groupDuplicateTitles(dictionaryTitles).map((group) => ({ title: group.title, files: group.files.map((file) => file.path) })),
  slowestNotes: slowest.slice(0, 5),
};

console.log(JSON.stringify(summary, null, 2));