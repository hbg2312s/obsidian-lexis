"use strict";

import { DEFAULT_SETTINGS } from "./default-settings";

const defaults = DEFAULT_SETTINGS as unknown as Record<string, unknown>;

/**
 * 数据 / 状态 / 密钥类设置：即使出现在某个分区里，也不参与"已修改"判定与"重置"。
 * 重置它们轻则丢失用户数据（复习记录、模式、标签规则、颜色地图），重则无法恢复
 * （bridgeToken、数据目录）。这里的键必须宁多勿少。
 */
export const NON_RESETTABLE_KEYS: ReadonlySet<string> = new Set([
  // 导航 / 折叠 / 排序状态
  "settingsSectionOrder", "settingsActiveTab", "settingsTabOrder", "settingsTabAssignments",
  "settingsGroupOrder", "settingsTabNames", "settingsCustomTabs",
  "inlineCollapsedGroups", "inlineSettingsCollapsed", "inlineCategoryOrder", "inlineFileOrder",
  "inlineCategoryOrderByParent", "statusBarExpanded",
  "homeRetireCollapsed", "homeSuspendedCollapsed", "homeArchivedCollapsed",
  "lastSelectionFolder", "lastReviewLinkSource", "lastReviewHub", "reviewRetentionConfirmed",
  // 用户内容 / 数据集合
  "vocabTags", "dicts", "vocabFolders", "excludeTags",
  "marginNoteSources", "highlightProfiles", "activeProfileId", "tagRules", "entryColors",
  // 内联颜色等自定义映射
  "inlineCategoryColors", "inlineCategoryOpacity", "inlineCategoryHighlight",
  "inlineFileColors", "inlineFileOpacity", "inlineFileHighlight", "inlineSourceHighlight",
  // 复习记录 / 计划 / 状态
  "reviewLog", "reviewHistory", "reviewEvents", "reviewAddedAt", "reviewCardMeta",
  "reviewCatalogInitialized", "reviewPriorities", "syntaxCardStates", "suspendedReviewItems",
  "reviewPlans", "reviewDailyTargets", "reviewGoalHistory",
  // 敏感 / 高风险
  "bridgeToken", "dataFolder", "language",
]);

const objectDefaults = new Map<string, unknown>();
for (const key of Object.keys(defaults)) {
  const value = defaults[key];
  if (value && typeof value === "object") objectDefaults.set(key, value);
}

/** 默认值里的对象需要用副本重置，避免把默认对象引用写进当前设置。 */
function defaultValue(key: string): unknown {
  if (!Object.prototype.hasOwnProperty.call(defaults, key)) return undefined;
  const raw = defaults[key];
  if (raw && typeof raw === "object") {
    try {
      return structuredClone(raw);
    } catch {
      return JSON.parse(JSON.stringify(raw));
    }
  }
  return raw;
}

export function sameSettingValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== typeof b) return false;
  if (typeof a === "object" && typeof b === "object") {
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch {
      return false;
    }
  }
  return false;
}

/** 只有存在于默认设置里、且不在黑名单里的键，才算可比较、可重置的配置项。 */
export function isResettableKey(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(defaults, key) && !NON_RESETTABLE_KEYS.has(key);
}

/** 过滤出一组可重置的配置键（去重、保留顺序）。 */
export function configKeys(keys: Iterable<string>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const key of keys) {
    if (seen.has(key)) continue;
    seen.add(key);
    if (isResettableKey(key)) out.push(key);
  }
  return out;
}

/** 这组键里，是否有任意一个与默认值不同。 */
export function keysModified(settings: Record<string, unknown>, keys: Iterable<string>): boolean {
  for (const key of keys) {
    if (!isResettableKey(key)) continue;
    if (!sameSettingValue(settings[key], defaultValue(key))) return true;
  }
  return false;
}

/** 返回这组键中偏离默认值的那些键。 */
export function modifiedKeys(settings: Record<string, unknown>, keys: Iterable<string>): string[] {
  const out: string[] = [];
  for (const key of keys) {
    if (!isResettableKey(key)) continue;
    if (!sameSettingValue(settings[key], defaultValue(key))) out.push(key);
  }
  return out;
}

/** 把这些键重置为默认值，返回实际被改动的键。 */
export function resetKeys(settings: Record<string, unknown>, keys: Iterable<string>): string[] {
  const changed: string[] = [];
  for (const key of keys) {
    if (!isResettableKey(key)) continue;
    const next = defaultValue(key);
    if (sameSettingValue(settings[key], next)) continue;
    (settings as Record<string, unknown>)[key] = next;
    changed.push(key);
  }
  return changed;
}

export interface SettingsReadCapture {
  /** 把渲染期的设置读取代理出去；写入直接落到原对象。 */
  proxy: Record<string, unknown>;
  /** 开始记录某个分区（topSection key）的读取。 */
  begin(key: string): void;
  /** 结束记录。 */
  end(): void;
  /** 分区 → 被读取过的设置键。 */
  reads: Map<string, Set<string>>;
}

/**
 * 渲染期采集：设置页是命令式渲染的（`new Setting(...)` 直接读 `plugin.settings.X`），
 * 没有显式的键注册表。用一层 Proxy 记录"某个分区构建期间读取了哪些设置键"，即可在零侵入
 * 的情况下得到"分区 → 配置键"的映射。只读代理，不会改变写入语义。
 */
export function createSettingsReadCapture(target: Record<string, unknown>): SettingsReadCapture {
  const reads = new Map<string, Set<string>>();
  let current: string | null = null;
  const proxy = new Proxy(target, {
    get(object, prop, receiver) {
      if (current && typeof prop === "string") {
        let set = reads.get(current);
        if (!set) reads.set(current, (set = new Set()));
        set.add(prop);
      }
      return Reflect.get(object, prop, receiver);
    },
    set(object, prop, value, receiver) {
      return Reflect.set(object, prop, value, receiver);
    },
  });
  return {
    proxy,
    begin(key: string) {
      current = key;
      if (!reads.has(key)) reads.set(key, new Set());
    },
    end() {
      current = null;
    },
    reads,
  };
}

/** 把"分区 → 键"按所属页面聚合，供页级"已修改"圆点与页级重置使用。 */
export function groupSectionKeysByPage(
  reads: Map<string, Set<string>>,
  tabForSection: (key: string) => string,
): Map<string, Set<string>> {
  const byPage = new Map<string, Set<string>>();
  for (const [section, keys] of reads) {
    if (!keys || keys.size === 0) continue;
    const page = tabForSection(section);
    let set = byPage.get(page);
    if (!set) byPage.set(page, (set = new Set()));
    for (const key of keys) set.add(key);
  }
  return byPage;
}
