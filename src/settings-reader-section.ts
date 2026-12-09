import { Setting } from "obsidian";
import type { SettingsRuntime } from "./settings-tab";
import type { PathSuggestConstructor } from "./settings-suggest";
import { addCurrentChoice } from "./settings-choice";
import { addSelectionPillActions, addSelectionPillPosition, addSelectionPillStyle } from "./settings-selection-pill";
import { normalizePopoverScale } from "./popover-scale";
import { DEFAULT_SETTINGS } from "./default-settings";

interface ReaderSettingsContext {
  plugin: SettingsRuntime;
  topSection(this: void, key: string, title: string): HTMLElement;
  PathSuggest: PathSuggestConstructor;
  mdFiles: string[];
  hasSuggest: boolean;
}

export function renderReaderSettings({ plugin, topSection, PathSuggest, mdFiles, hasSuggest }: ReaderSettingsContext): void {
  const t = plugin.t.bind(plugin), save = () => plugin.saveSettings();
  const card = topSection("popover", t("settings.pagePopover"));
  new Setting(card).setName(t("settings.clickHighlightToOpen")).setDesc(t("settings.clickHighlightToOpenDesc"))
    .addToggle((toggle) => toggle.setValue(plugin.settings.clickHighlightToOpen !== false).onChange(async (value) => { plugin.settings.clickHighlightToOpen = value; await save(); }));
  addCurrentChoice(new Setting(card).setName(t("settings.popoverEditMode")), [
    { value: "inline", label: t("settings.popoverEditInline") }, { value: "window", label: t("settings.popoverEditWindow") },
  ], plugin.settings.popoverEditMode, async (value) => { plugin.settings.popoverEditMode = value; await save(); });
  new Setting(card).setName(t("settings.hoverDelay")).setDesc(t("settings.hoverDelayDesc"))
    .addSlider((slider) => slider.setLimits(0, 3, .1).setValue(plugin.settings.hoverDelayMs / 1000).onChange(async (value) => { plugin.settings.hoverDelayMs = Math.round(value * 1000); await save(); }));
  new Setting(card).setName(t("settings.popoverScale")).setDesc(t("settings.popoverScaleDesc"))
    .addSlider((slider) => slider.setLimits(70, 140, 5).setValue(Math.round(normalizePopoverScale(plugin.settings.popoverScale) * 100)).onChange(async (value) => { plugin.settings.popoverScale = value / 100; await save(); }));
  new Setting(card).setName(t("settings.popoverOutline")).setDesc(t("settings.popoverOutlineDesc"))
    .addToggle((toggle) => toggle.setValue(plugin.settings.popoverOutline !== false).onChange(async (value) => { plugin.settings.popoverOutline = value; await save(); }));
  addCurrentChoice(new Setting(card).setName(t("settings.outlineDepth")).setDesc(t("settings.outlineDepthDesc")), [
    { value: "2", label: t("settings.outlineDepth2") },
    { value: "3", label: t("settings.outlineDepth3") },
    { value: "4", label: t("settings.outlineDepth4") },
  ], String(plugin.settings.outlineDepth || 3), async (value) => { plugin.settings.outlineDepth = Number(value) || 3; await save(); });
  new Setting(card).setName(t("settings.showRelated")).addToggle((toggle) => toggle.setValue(plugin.settings.showRelated).onChange(async (value) => { plugin.settings.showRelated = value; await save(); }));

  const pillCard = topSection("selection-pill", t("settings.pagePill"));
  new Setting(pillCard).setName(t("settings.selectionPill"))
    .addToggle((toggle) => toggle.setValue(plugin.settings.selectionPill).onChange(async (value) => { plugin.settings.selectionPill = value; await save(); if (!value) plugin.removeSelPill(); }));
  addSelectionPillActions(pillCard, { Setting, settings: plugin.settings, t, save });
  addSelectionPillStyle(pillCard, { Setting, settings: plugin.settings, t, save });
  addSelectionPillPosition(pillCard, { Setting, settings: plugin.settings, t, save });

  const templates = topSection("templates", t("settings.newEntry"));
  addCurrentChoice(new Setting(templates).setName(t("settings.emptyNotePreset")).setDesc(t("settings.emptyNotePresetDesc")), [
    { value: "blank", label: t("settings.emptyNoteBlank") }, { value: "occ", label: t("settings.emptyNoteOccurrences") },
  ], plugin.settings.emptyNotePreset, async (value) => { plugin.settings.emptyNotePreset = value; await save(); });
  new Setting(templates).setName(t("settings.defaultTemplate")).setDesc(t("settings.defaultTemplateDesc"))
    .addText((input) => {
      input.setValue(plugin.settings.newWordTemplate);
      const apply = async (value: string) => { plugin.settings.newWordTemplate = value.trim(); await save(); };
      input.onChange(apply);
      if (hasSuggest) new PathSuggest(plugin.app, input.inputEl, () => mdFiles, (value) => { input.setValue(value); void apply(value); });
    });

  const sources = topSection("occurrences", t("settings.sourcesAndNotes"));
  const clear = async () => { plugin._occCache.clear(); await save(); };
  new Setting(sources).setName(t("settings.showOccurrences")).setDesc(t("settings.showOccurrencesDesc"))
    .addToggle((toggle) => toggle.setValue(plugin.settings.showOccurrences).onChange(async (value) => { plugin.settings.showOccurrences = value; await clear(); }));
  new Setting(sources).setName(t("settings.pdfOccurrences")).setDesc(t("settings.pdfOccurrencesDesc"))
    .addToggle((toggle) => toggle.setValue(plugin.settings.includePdfOccurrences !== false).onChange(async (value) => { plugin.settings.includePdfOccurrences = value; await clear(); }));
  new Setting(sources).setName(t("settings.occurrenceLimit"))
    .addSlider((slider) => slider.setLimits(1, 15, 1).setValue(plugin.settings.occurrenceLimit).onChange(async (value) => { plugin.settings.occurrenceLimit = value; await clear(); }));
  new Setting(sources).setName(t("settings.occurrenceScope")).setDesc(t("settings.occurrenceScopeDesc"))
    .addText((input) => input.setPlaceholder(t("settings.wholeVault")).setValue(plugin.settings.occurrenceFolders).onChange(async (value) => { plugin.settings.occurrenceFolders = value.trim(); await clear(); }));
  const occurrence = new Setting(sources).setName(t("settings.occurrenceTemplate")).setDesc(t("settings.occurrenceTemplateDesc"))
    .addTextArea((input) => input.setPlaceholder(DEFAULT_SETTINGS.occurrenceTemplate).setValue(plugin.settings.occurrenceTemplate)
      .onChange(async (value) => { plugin.settings.occurrenceTemplate = value; await save(); }));
  occurrence.settingEl.addClass("lexis-template-setting");
  occurrence.controlEl.querySelector("textarea").rows = 4;
  new Setting(sources).setName(t("settings.annotationHeading")).setDesc(t("settings.annotationHeadingDesc"))
    .addText((input) => input.setPlaceholder(t("settings.annotationHeadingExample")).setValue(plugin.settings.annotationHeading).onChange(async (value) => { plugin.settings.annotationHeading = value; await save(); }));
}
