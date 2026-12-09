# Lexis 定制版 · 接手文档（最后更新 2026-12-09）

> 这份是"当前状态"的简版交接。更细的历史背景见 `docs/handoff-panel-fix.md`、`docs/handoff-popover-outline.md`。

## 1. 仓库与库路径

- 仓库：`F:\workspace 2026\Obsidian\插件\lexis-custom`（分支 `custom`，版本 1.17.30）
- 插件身份：`manifest.json` → `id: lexis-custom`，`name: Lexis 定制版`（与原版 `lexis` 区分，勿改回）
- 测试库：
  - 性能副本 OB3D：`F:\workspace 2026\Obsidian\性能测试库\OB 3D`
  - 测试库：`F:\workspace 2026\Obsidian\测试库\TestOB`
  - 真实库：`F:\Obsidian blender\OB 3D`
- 说明：工作区曾被整体重组；若上面路径变了，就在各 vault 下找 `.obsidian/plugins/lexis-custom` 定位。

## 2. 构建 / 测试 / 安装

```powershell
cd "F:\workspace 2026\Obsidian\插件\lexis-custom"
npm test                 # 现为 427 项，必须全绿
npx tsc --noEmit         # 类型检查
npm run build            # tsc + esbuild，输出根目录 main.js
.\install.ps1 -Vault "<库路径>" -NoBuild   # 复制 main.js/manifest/styles.css 到库并备份
```

- `install.ps1` 会**从 manifest 读取 id** 作为插件目录名（现在就是 `lexis-custom`），改名后无需手改脚本。
- 装进目录 ≠ 已加载：Obsidian 里必须「重新加载 Obsidian」或 `Ctrl+R`。

## 3. 已实现的自定义功能（相对上游）

- **概念义项**：一个「概念」挂多个「义项」（各篇标题自带语境、不同名）。相关文件：
  - `src/concept-senses.ts`（senses 块解析 / 追加，纯函数 + 单测 `tests/concept-senses.test.mjs`）
  - `src/concept-senses-view.ts`（阅读视图把义项渲染成可点卡片）
  - `src/concept-popover-tabs.ts`（悬浮卡顶部「概览 / 各义项」标签，同层切换）
  - `src/concept-sense-command.ts`（命令「为当前概念新建义项…」，自动建笔记并登记）
  - `src/concept-backlink.ts`（阅读视图顶部「属于概念：X」反链）
  - 写法（概念笔记正文里）：

    ```
    ```lexis
    senses
    [[概念A·尼采]] 尼采
    [[概念A·海德格尔]] — 海德格尔
    ```
    ```
- **划词药丸自定义**：图标化（默认只显示图标）、按钮显隐+排序、外观（颜色/不透明度/分隔线）、位置与大小。见 `settings-selection-pill.ts`、`selection-pill-position.ts`、`reader-interactions.ts`。
- **悬浮卡整体缩放**：设置「悬浮卡 → 预览卡片缩放」70%–140%（`popover-scale.ts`，`transform: scale` 整卡缩放）。
- **悬浮卡预览大纲**：`popover-outline.ts` / `outline-model.ts` / `outline-command.ts`；桌面常驻细栏、窄屏「目录」按钮；默认卡宽 560。
- **三弹窗空白修复**：`t` 方法丢 `this`（`highlight-panel`/`quick-search`/`duplicate-modal`/`highlight-profile-runtime`）。
- **数据目录校验**：放行插件自己的 `Lexis-data/diagnostics.json`（曾导致 `writeDiagnosticsOnStartup=true` 的库加载失败）。
- **设置界面**：改为**左侧竖排导航（14 页 / 5 组）+ 右侧单页卡片**，见第 4 节。
- **设置页增强（2026-12-09）**：页级「已修改」圆点（实时随控件变化刷新）、左栏「仅看已修改」过滤、每页/（多卡片页的）每卡片「重置为默认」、搜索命中的「页面 › 分区」面包屑 + 点击跳转并高亮命中词。实现：
  - `src/settings-modifiers.ts`：纯逻辑 + 渲染期**读取采集**（Proxy 记录每个 `topSection` 构建期间读了哪些设置键，零侵入得到「分区/页面 → 设置键」映射）+ `NON_RESETTABLE_KEYS` 数据键黑名单。重置/「已修改」只作用于**存在默认值的配置键**；复习记录、模式、标签规则、颜色地图、`bridgeToken`、`dataFolder`、`language` 等一律排除，避免误删数据。
  - `settings-navigation.ts`：导航圆点、`is-only-modified` 过滤、页头/卡片重置按钮、`refreshModifiers()` 返回给外壳实时刷新。
  - `settings-search.ts`：面包屑（`crumbFor`）与 `highlightTermsIn` 高亮，新增纯函数 `searchTerms`/`textMatchRanges`。
  - `settings-tab.ts`：安装采集、读取结束后按 `settingsTabForSection` 聚合页面键、构造 `modifiers` 传入导航。
  - 单测：`tests/settings-modifiers.test.mjs`，并扩充 `tests/settings-search.test.mjs`。
- **设置归类拆分（2026-12-09）**：删除「收录与配色」页，原 `vocabulary-rules` 单卡拆成两张——「收录规则」（`topSection("vocabulary-rules")`，归「词典与来源」页）+「标签配色」（`topSection("tag-colors")`，归「高亮」页）。`SETTINGS_TABS` 页面数 14→13；`settings-navigation.test.mjs` 计数同步更新。
- **划词药丸同步（2026-12-09，浏览器扩展）**：`bridge-api.ts` 的 `styleConfig` 增导出 `selectionPillIconOnly / selectionPillColor / selectionPillOpacity / selectionPillDividers`；`pkg/browser-extension/content.js` 据此应用（文件夹按钮图标化、底色/透明度、前景对比色、`no-dividers`），`content.css` 增对应样式。MarginNote 扩展仍待同步。
- **概念 senses 缓存（2026-12-09）**：新增 `_conceptSensesCache`（按文件路径缓存 `extractSenses` 结果），`reader-ui.showPopover` 命中缓存即免读正文；`highlight-index.maybeRebuild` 在文件变更/改名时失效对应条目。
- **概念义项展示（2026-12-09）**：`concept-senses-view.ts` 抽出可复用的 `renderSenseCardList`（含摘要）；`reader-ui` 概念概览顶部插入 `.lexis-popover-senses` 义项卡列表；`quick-search.ts` 对概念条目异步显示 `×N` 徽标（`senseCount` → `conceptSensesFor` 缓存）。样式在 `styles.css`。

## 4. 设置界面结构（左导航 14 页 / 5 组）

模型在 `src/settings-navigation-model.ts` 的 `SETTINGS_TABS`；渲染外壳在 `src/settings-navigation.ts`（左侧竖排 + 图标 + 分组 + 上下键 + 默认展开 + 窄屏回退）。分区渲染仍是各 `settings-*.ts` + `settings-tab.ts` 的 `topSection(key)`。

- 基础：常规、移动端
- 内容：词典与来源、内联词条、新建与模板、收录与配色
- 阅读：高亮、悬浮卡、划词药丸、出处与备注
- 复习：复习与调度
- 系统：数据与维护、集成、帮助

注意：`topSection` 的 key 必须在模型里出现且只出现一次（有单测校验）。右栏每页顶部有「页面标题 + 说明」，进入页面默认展开该页分区。

## 5. 硬约束（必读）

1. **单文件 ≤ 500 行**（`tests/source-size.test.mjs`）。`src/main.ts` 已到上限：新命令放 `src/custom-commands.ts`，插件方法走 `highlight-profile-runtime.ts` 这类 mixin。
2. **新文案成对写进 `src/custom-i18n.ts`**（zh + en），不要散落到别处。
3. **行尾 LF**；不要整文件重排/格式化，diff 会失控。
4. **脚本一律 ASCII-only**；**不要用 PowerShell 管道改 `.ts`/`.css`**（PS5.1 会按 GBK 读 UTF-8 导致乱码）。改代码用编辑器/工具。
5. **数据目录校验**：`Lexis-data` 根只允许 encounter 快照（`windows--*.json` 等）、`diagnostics.json`、`reviews/` 子目录。
6. **代码围栏 `lexis` / `rel` 是用户语法，别改**；内部 id 用 `lexis-custom`。
7. 概念 `senses` 块里的 `[[链接]]` 在代码块内，Obsidian 的 `resolvedLinks` **不统计**；反查要用 `extractSenses()` 读正文核对。
8. 上游自动更新已禁用（`settings-maintenance.ts` 的 `allowUpstreamUpdates`）。

## 6. 已知待办 / 可继续优化

- ~~设置页加分项~~（**已实现 2026-12-09**）：页级「已修改」圆点 +「仅看已修改」、每页/每卡片「重置」、搜索命中的面包屑 + 跳到该行高亮。细节见 §3。
- ~~设置归类~~（**已实现 2026-12-09**）：拆成「收录规则」（归词典）+「标签配色」（归高亮），见 §3。
- 概念义项：~~索引期预扫描~~ → 已用**按文件懒缓存** `_conceptSensesCache` 实现（2026-12-09，省掉重复悬停读文件；文件变更失效）；~~快速搜索「×N 义项」~~ 与 ~~悬浮卡概览带摘要义项列表~~ **均已实现（2026-12-09）**：`quick-search.ts` 异步按文件补 `×N` 徽标（复用 `conceptSensesFor` 缓存）；`reader-ui.showPopover` 在概念概览顶部插入 `.lexis-popover-senses`（`renderSenseCardList` 复用阅读视图卡片）。**待决策**：义项是否各自进复习队列 / 概念概览是否参与复习（产品策略）。
- 划词按钮同步：~~浏览器扩展~~ 已同步「图标化 + 配色」（2026-12-09）。**MarginNote 扩展尚待同步**。
- 当前工作区有**未提交改动**：设置页增强（见 §3）。如需我提交到 `custom` 分支请告知。

## 7. 近期提交（便于定位）

```
38e4262 style: hide card disclosure triangles in settings
952210b style: settings page header, expanded-by-default sections, cleaner cards
01e2839 feat: left vertical settings navigation with regrouped pages and icons
0244025 feat: overall popover scale (70%-140%) with settings slider
a9568e5 fix: allow plugin's own diagnostics.json in Lexis-data root validation
2830519 custom: concept senses, selection-pill customization, popover outline fixes; rename to Lexis 定制版
```
