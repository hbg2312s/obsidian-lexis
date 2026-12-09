export interface SettingsTabGroup {
  id: string;
  name: string;
  icon?: string;
  group?: string;
  desc?: string;
}

/** 左侧导航的页面（page = 右栏一页）。sections = 归入该页的分区 key。 */
export interface SettingsPageDef {
  id: string;
  label: string;
  desc?: string;
  sections: readonly string[];
  icon?: string;
  /** 分组标题的 i18n key；同组页面在左栏归在一起。 */
  group?: string;
}

export const SETTINGS_TABS: readonly SettingsPageDef[] = [
  { id: "general", label: "settings.pageGeneral", desc: "settings.pageGeneralDesc", sections: ["general"], icon: "settings", group: "settings.groupBasic" },
  { id: "mobile", label: "settings.pageMobile", desc: "settings.pageMobileDesc", sections: ["mobile"], icon: "smartphone", group: "settings.groupBasic" },

  { id: "dictionary", label: "settings.pageDictionary", desc: "settings.pageDictionaryDesc", sections: ["dictionary"], icon: "book", group: "settings.groupContent" },
  { id: "inline", label: "settings.pageInline", desc: "settings.pageInlineDesc", sections: ["inline"], icon: "link", group: "settings.groupContent" },
  { id: "templates", label: "settings.pageTemplates", desc: "settings.pageTemplatesDesc", sections: ["templates"], icon: "file-plus", group: "settings.groupContent" },
  { id: "rules", label: "settings.pageRules", desc: "settings.pageRulesDesc", sections: ["vocabulary-rules"], icon: "palette", group: "settings.groupContent" },

  { id: "highlight", label: "settings.pageHighlight", desc: "settings.pageHighlightDesc", sections: ["highlight"], icon: "highlighter", group: "settings.groupReading" },
  { id: "popover", label: "settings.pagePopover", desc: "settings.pagePopoverDesc", sections: ["popover"], icon: "layout", group: "settings.groupReading" },
  { id: "pill", label: "settings.pagePill", desc: "settings.pagePillDesc", sections: ["selection-pill"], icon: "mouse-pointer", group: "settings.groupReading" },
  { id: "occurrences", label: "settings.pageOccurrences", desc: "settings.pageOccurrencesDesc", sections: ["occurrences"], icon: "map-pin", group: "settings.groupReading" },

  { id: "review", label: "settings.pageReview", desc: "settings.pageReviewDesc", sections: ["review"], icon: "repeat", group: "settings.groupReview" },

  { id: "data", label: "settings.pageData", desc: "settings.pageDataDesc", sections: ["data"], icon: "database", group: "settings.groupSystem" },
  { id: "integrations", label: "settings.pageIntegrations", desc: "settings.pageIntegrationsDesc", sections: ["bridge", "marginnote"], icon: "plug", group: "settings.groupSystem" },
  { id: "help", label: "settings.pageHelp", desc: "settings.pageHelpDesc", sections: ["manual"], icon: "help-circle", group: "settings.groupSystem" },
] as const;

export function settingsTabGroups(custom: SettingsTabGroup[] = [], names: Record<string, string> = {}, t: (key: string) => string): SettingsTabGroup[] {
  const groups: SettingsTabGroup[] = SETTINGS_TABS.map((tab) => ({
    id: tab.id,
    name: names[tab.id]?.trim() || t(tab.label),
    icon: tab.icon,
    group: tab.group,
    desc: "desc" in tab ? tab.desc : undefined,
  }));
  for (const group of custom) if (group.id.startsWith("custom-") && group.name.trim() && !groups.some((item) => item.id === group.id)) {
    groups.push({ ...group, name: group.name.trim(), group: group.group || "settings.groupCustom" });
  }
  return groups;
}

export function settingsTabForSection(key: string, assignments: Record<string, string>, groups: readonly { id: string }[] = SETTINGS_TABS): string {
  const saved = assignments[key];
  if (groups.some((tab) => tab.id === saved)) return saved;
  return SETTINGS_TABS.find((tab) => (tab.sections as readonly string[]).includes(key))?.id || "general";
}

export function reorderVisibleSections(order: readonly string[], visible: readonly string[]): string[] {
  const keys = new Set(visible);
  let index = 0;
  return order.map((key) => keys.has(key) ? visible[index++] : key);
}
