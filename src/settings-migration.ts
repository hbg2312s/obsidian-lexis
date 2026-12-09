"use strict";

import type { EntryColor, LexisSettings } from "./types";

type StoredSettings = Partial<LexisSettings> & { colorRoles?: EntryColor[]; encounterFolder?: string };

interface LegacyMigrationResult {
  settings: StoredSettings;
  migrated: boolean;
}

function pluginFolderName(manifestDir: string | undefined, pluginId: string): string {
  return (manifestDir || pluginId).replace(/\/+$/, "").split("/").pop() || pluginId;
}

function mergeRecord(legacy: unknown, current: unknown): Record<string, unknown> {
  const left = legacy && typeof legacy === "object" && !Array.isArray(legacy) ? legacy as Record<string, unknown> : {};
  const right = current && typeof current === "object" && !Array.isArray(current) ? current as Record<string, unknown> : {};
  return { ...left, ...right };
}

function migrateLegacySettings(current: StoredSettings, legacy: StoredSettings | null): LegacyMigrationResult {
  if (!legacy || current.legacySettingsImported) return { settings: current, migrated: false };
  return {
    settings: {
      ...current,
      ...legacy,
      reviewLog: mergeRecord(legacy.reviewLog, current.reviewLog) as LexisSettings["reviewLog"],
      reviewHistory: mergeRecord(legacy.reviewHistory, current.reviewHistory) as LexisSettings["reviewHistory"],
      syntaxCardStates: mergeRecord(legacy.syntaxCardStates, current.syntaxCardStates),
      legacySettingsImported: true,
    },
    migrated: true,
  };
}

function migrateEntryColors(settings: StoredSettings): LegacyMigrationResult {
  let next = settings;
  let migrated = false;
  if (Array.isArray(settings.colorRoles) && !Array.isArray(settings.entryColors)) {
    const { colorRoles, ...current } = settings;
    next = { ...current, entryColors: colorRoles };
    migrated = true;
  }
  return { settings: migratePopoverWidth(next), migrated };
}

// 旧默认卡宽 460 在桌面装不下大纲细栏：对“从未迁移过、且仍是旧默认值”的库一次性提到 560。
// 标记键 popoverWidthMigrated 不在 DEFAULT_SETTINGS 里，旧库没有它即可判定未迁移；已迁移的库不再覆盖用户手动拖拽的宽度。
function migratePopoverWidth(settings: StoredSettings): StoredSettings {
  if ((settings as { popoverWidthMigrated?: boolean }).popoverWidthMigrated === true) return settings;
  if (settings.popoverWidth === 460) settings.popoverWidth = 560;
  (settings as StoredSettings & { popoverWidthMigrated?: boolean }).popoverWidthMigrated = true;
  return settings;
}

export { migrateEntryColors, migrateLegacySettings, pluginFolderName };
export type { StoredSettings };
