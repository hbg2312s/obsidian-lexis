import type { TFile } from "obsidian";

export type Language = "zh" | "en";
export type HighlightStyle = "wavy" | "underline" | "background";
export type HighlightMode = "automatic" | "manual";
export type InlineClassificationMode = "heading" | "file";
export type InlineHeadingLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type EmptyNotePreset = "blank" | "occ";
export type CardFront = "note" | "cloze";
export type AnnotationImageLocation = "obsidian" | "custom";
export type ReviewContentMode = "notes" | "context" | "syntax" | "both";
export type ReviewMode = "scheduled" | "cram";
export type ReviewScopeMode = "vocab" | "folder" | "links" | "tag" | "current";
export type ReviewSortKey = "due" | "wordCount" | "modified" | "created" | "frequency" | "random";
export type ReviewSortDirection = "asc" | "desc";
export type SelectionPillAction = "add" | "lookup" | "dictionary" | "alias";
export type SelectionPillOrder =
  | "add-dictionary-alias"
  | "add-alias-dictionary"
  | "dictionary-add-alias"
  | "dictionary-alias-add"
  | "alias-add-dictionary"
  | "alias-dictionary-add";

export interface ReviewCardState {
  s?: number | null;
  d?: number | null;
  due?: string | null;
  last?: string | null;
  reps?: number | null;
  lapses?: number | null;
  history?: ReviewHistoryEvent[];
}

export interface ReviewRange {
  dictionaryIds?: string[] | null;
  scope?: ReviewScopeMode;
  folder?: string;
  linkSource?: string;
  tag?: string;
  file?: string;
  sources?: ReviewSource[];
}

export interface ReviewOptions extends ReviewRange {
  content?: ReviewContentMode;
  mode?: ReviewMode;
  batchSize?: number | null;
  rounds?: number;
  planId?: string;
  excludedKeys?: string[];
  sortBy?: ReviewSortKey;
  sortDirection?: ReviewSortDirection;
  targetKeys?: string[];
  dailyCardLimit?: number;
}

export interface ReviewSource {
  scope: "vocab" | "folder" | "links" | "tag" | "file";
  value: string;
}

export interface ReviewPlan extends ReviewRange {
  id: string;
  name: string;
  content: ReviewContentMode;
  mode?: ReviewMode;
  batchSize?: number | null;
  rounds?: number;
  deadline?: string;
  sortBy?: ReviewSortKey;
  sortDirection?: ReviewSortDirection;
}

export interface ReviewPracticeProgress { date: string; counts: Record<string, number> }

export interface ReviewDailyTarget {
  date: string;
  keys: string[];
  goal: number;
  minimum: number;
}

export interface SyntaxReviewCard {
  headingPath?: string[];
  id: string;
  memberIds: string[];
  members?: SyntaxReviewMember[];
  kind: "inline" | "bidirectional" | "block" | "cloze";
  front: string;
  combinedFront?: string;
  clozeAnswer?: string;
  clozeIndex?: number;
  back: string;
  line: number;
}

export interface SyntaxReviewMember {
  id: string;
  front: string;
  answer?: string;
  clozeIndex?: number;
  card: ReviewCardState;
}

export interface ReviewItem {
  type: "note" | "syntax";
  file: TFile;
  card: ReviewCardState;
  syntax?: SyntaxReviewCard;
}

export interface SuspendedReviewEntry {
  key: string;
  type: "note" | "syntax";
  file: TFile;
  label: string;
  line?: number;
}

export interface ReviewStateSnapshot {
  note?: ReviewCardState | null;
  syntax?: Record<string, ReviewCardState | null>;
}

export interface DictionarySetting {
  id?: string;
  name?: string;
  sources?: DictionarySource[];
  folder: string;
  template: string;
  tag?: string;
  highlight?: boolean;
  color?: string;
  opacity?: number;
  /** 只在列出的文件夹（含子文件夹）里显示这本词典的高亮；空=不限。 */
  showIn?: string[];
  /** 在这些文件夹里不显示；优先级高于 showIn。 */
  hideIn?: string[];
}

export interface DictionarySource {
  kind: "folder" | "tag" | "file" | "links";
  value: string;
}

/** 高亮模式：一组词典的开关快照，可在状态栏一键切换。 */
export interface HighlightProfile {
  id: string;
  name: string;
  enabled: string[];
  /** 进入这些文件夹（含子文件夹）时自动套用本模式；空表示只能手动启用。 */
  folders?: string[];
}

export interface TagRule {
  tag: string;
  color?: string;
  style?: HighlightStyle | "";
  opacity?: number;
}

export interface EntryColor {
  name: string;
  color: string;
}

export interface InlineColorTokenUsage {
  token: string;
  count: number;
  fileCount: number;
}

export interface ReviewHistoryEvent {
  date: string;
  s: number;
  grade: number;
  retention: number;
}

export interface ReviewLogEvent {
  id: string;
  date: string;
  timestamp: string;
  precision: "day" | "time";
  type: "note" | "syntax";
  filePath: string;
  label: string;
  line?: number;
  memberKeys: string[];
  grade: number;
  retention: number;
}

export interface LexisSettings {
  legacySettingsImported?: boolean;
  language: Language;
  marginNoteExportFolder: string;
  marginNoteAutoExport: boolean;
  marginNoteSources: string[] | null;
  marginNoteFollowVisibility: boolean;
  statusBarVisible: boolean;
  statusBarExpanded: boolean;
  vocabTags: string;
  includeAliases: boolean;
  aliasSources: string;
  inlineEntriesEnabled: boolean;
  inlineEntryDelimiter: string;
  inlineAliasDelimiter: string;
  inlineClassificationMode: InlineClassificationMode;
  inlineHeadingLevel: InlineHeadingLevel;
  inlineCategoryColors: Record<string, string>;
  inlineCategoryOpacity: Record<string, number>;
  inlineCategoryHighlight: Record<string, boolean>;
  inlineFileColors: Record<string, string>;
  inlineFileOpacity: Record<string, number>;
  inlineFileHighlight: Record<string, boolean>;
  inlineSourceHighlight: Record<string, boolean>;
  inlineCollapsedGroups: Record<string, boolean>;
  inlineSettingsCollapsed: Record<string, boolean>;
  inlineCategoryOrder: string[];
  inlineFileOrder: string[];
  inlineCategoryOrderByParent: Record<string, string[]>;
  settingsSectionOrder: string[];
  settingsActiveTab: string;
  settingsTabOrder: string[];
  settingsTabAssignments: Record<string, string>;
  settingsGroupOrder: Record<string, string[]>;
  settingsTabNames: Record<string, string>;
  settingsCustomTabs: Array<{ id: string; name: string }>;
  enableHighlight: boolean;
  highlightMode: HighlightMode;
  /** 高亮模式列表；为空表示不启用模式，直接用各词典自己的开关。 */
  highlightProfiles: HighlightProfile[];
  /** 当前模式 id；空串表示"不套用模式"（按各词典自己的开关）。 */
  activeProfileId: string;
  /** 未套用模式时各词典的开关快照，首次切模式前记录，供"不套用模式"还原。 */
  dictionaryBaseline?: string[];
  /** 只在列出的文件夹里高亮（每行/逗号分隔）；空串表示全库。 */
  highlightOnlyFolders: string;
  /** 同一词条在一篇笔记里只高亮第一次出现。 */
  highlightOncePerNote: boolean;
  /** 排查用：启动完成后把运行时诊断写到 dataFolder/diagnostics.json。 */
  writeDiagnosticsOnStartup: boolean;
  enableLivePreview: boolean;
  highlightStyle: HighlightStyle;
  highlightColor: string;
  highlightOpacity: number;
  popoverWidth: number;
  popoverMaxHeight: number;
  popoverFontSize: number;
  popoverScale: number;
  popoverEditMode: "inline" | "window";
  /** 悬浮卡左侧「预览大纲」：列出词条正文标题，点一下滚到对应小节。 */
  popoverOutline: boolean;
  /** 大纲最深到几级标题（2 / 3 / 4，默认 3）。 */
  outlineDepth: number;
  hoverDelayMs: number;
  clickHighlightToOpen: boolean;
  mobileTapAction: "popover" | "open";
  fadeByMemory: boolean;
  fadeFloor: number;
  hoverFeedback: boolean;
  hoverFeedbackDays: number;
  retireCandidateDays: number;
  dataFolder: string;
  learningStorageVersion?: number;
  reviewEventsRetentionDays: number;
  reviewRetentionConfirmed: boolean;
  homeRetireCollapsed: boolean;
  homeSuspendedCollapsed: boolean;
  homeArchivedCollapsed: boolean;
  entryColors: EntryColor[];
  tagRules: TagRule[];
  showRelated: boolean;
  showOccurrences: boolean;
  includePdfOccurrences: boolean;
  occurrenceLimit: number;
  occurrenceFolders: string;
  requestRetention: number;
  newPerDay: number;
  maxReviewsPerSession: number;
  reviewDailyGoal: number;
  reviewMinimumGoal: number;
  reviewPlans: ReviewPlan[];
  reviewPracticeProgress?: Record<string, ReviewPracticeProgress>;
  reviewDailyTargets: Record<string, ReviewDailyTarget>;
  reviewGoalHistory: Record<string, { goal: number; minimum: number }>;
  reviewLog: Record<string, number>;
  reviewHistory: Record<string, ReviewHistoryEvent[]>;
  reviewEvents: ReviewLogEvent[];
  reviewAddedAt: Record<string, string>;
  reviewCardMeta: Record<string, { filePath: string; discoveredAt: string | null }>;
  reviewCatalogInitialized: boolean;
  reviewPriorities: Record<string, import("./review-priority").ReviewPriority>;
  syntaxCardStates: Record<string, ReviewCardState>;
  suspendedReviewItems: Record<string, boolean>;
  showReviewMetadata: boolean;
  flashcardInlineTemplate: string;
  flashcardBidirectionalTemplate: string;
  flashcardBlockTemplate: string;
  flashcardClozeTemplate: string;
  newWordTemplate: string;
  emptyNotePreset: EmptyNotePreset;
  occurrenceTemplate: string;
  annotationHeading: string;
  annotationImageLocation: AnnotationImageLocation;
  annotationImageFolder: string;
  cardFront: CardFront;
  reviewBottomSpace: number;
  reviewLinkMode: "current" | "tab";
  lastReviewLinkSource: string;
  lastReviewHub: string;
  bridgeEnabled: boolean;
  bridgePort: number;
  bridgeToken: string;
  selectionPill: boolean;
  selectionPillOrder: SelectionPillOrder;
  /** 药丸里显示哪些按钮，按数组顺序排列。 */
  selectionPillActions: SelectionPillAction[];
  selectionPillOffsetX: number;
  selectionPillOffsetY: number;
  selectionPillScale: number;
  /** 药丸按钮是否只显示图标（隐藏文字标签），默认 true。 */
  selectionPillIconOnly: boolean;
  /** 药丸背景色；空字符串表示跟随主题强调色。 */
  selectionPillColor: string;
  /** 药丸背景不透明度 0.4–1，默认 1。 */
  selectionPillOpacity: number;
  /** 是否显示按钮之间的分隔竖线，默认 true。 */
  selectionPillDividers: boolean;
  lastSelectionFolder: string;
  enablePdfHighlight: boolean;
  dicts: DictionarySetting[];
  vocabFolders: string;
  excludeTags: string;
  vocabFolder?: string;
  excludeTag?: string;
  tagRulesText?: string;
}

export interface HeadingRef {
  name: string;
  level: number;
  line: number;
}

export interface LexisEntry {
  display: string;
  canonical?: string;
  aliases?: string[];
  file: TFile;
  isAlias: boolean;
  tags: Set<string>;
  archived?: boolean;
  retired?: boolean;
  pinned?: boolean;
  cardS?: number | null;
  inline?: boolean;
  annotation?: string;
  colorToken?: string;
  category?: string;
  categoryPath?: string[];
  headingPath?: HeadingRef[];
  line?: number;
}

export interface InlineCategoryOccurrence {
  id: string;
  name: string;
  level: number;
  line: number;
  file: TFile;
  count: number;
}

export interface LexisStats {
  words: number;
  aliases: number;
  inlineEntries: number;
  due: number;
}

export interface BridgeWord {
  key: string;
  word: string;
  alias: boolean;
  inline: boolean;
  tags: string[];
  file?: string;
  color: string;
  opacity: number;
  visible: boolean;
  wstyle: HighlightStyle;
}
