# 本分支的自定义改动（Lexis custom）

本仓库是 [Heptazero/obsidian-lexis](https://github.com/Heptazero/obsidian-lexis) 的定制分支，基线版本 `1.17.30`。
上游代码保持 MIT 授权，改动同样遵循 `LICENSE`。

- 分支：`custom`
- 上游：`origin/main`（`git fetch origin && git rebase origin/main` 合入上游改动）
- 构建：`npm install` → `npm run build`（`tsc --noEmit` + esbuild 产出 `main.js`）
- 测试：`npm test`（`node --test`，当前 376 项全绿）

## 已完成的改动

### 1. 悬浮预览保留多级标题（并让标题吃主题样式）

问题有两层：

- `compactSections()` 原来用一条正则删掉了"只有子标题、正文挂在更深层标题下"的父标题，
  于是 `## 释义` + `### 名词` 在卡片里层级塌掉。现在改为按标题层级判断：
  只有整个子树都没有内容才删（`src/preview-headings.ts`）。
- 悬浮卡的内容容器原来是一个裸 `div`，不带 `markdown-rendered` 类，
  Obsidian 主题的标题样式不生效。现在加了该类（`src/reader-ui.ts`）。

渲染后的空标题清理同步改成层级感知（`src/reader-content.ts` 的 `renderNoteInto`）。

### 2. 主动查词命令

新增命令 `lookup-selection`：「主动查词（选中或光标下的词）」。

- 有选区时取选区文本，没有选区时用编辑器自己的词边界取光标所在词；
- 文本超过 60 字、多行或纯符号则不触发；
- 命中词典后复用现有的 `showManualLookup()`，在选区位置弹出同一个悬浮卡；
- 未命中给一条 Notice，不打扰用户。

文件：`src/lookup-selection.ts`、`src/lookup-target.ts`。
该命令在自动高亮和手动模式下都可用，快捷键在「设置 → 快捷键」里自行绑定。

### 3. 悬浮卡上的「已掌握」

卡片右上角原来只有「加注」和「删除」，归档入口是标题下方的一个文字小标签。
现在右上角多了一个勾选按钮：点击即标为已掌握（复用归档语义——隐去高亮、暂停复习），
已归档的词条则显示为「恢复」按钮，走原来的恢复弹窗。

之所以复用归档：作者自己的 Home「淘汰法庭」里那个「已掌握」按钮调的就是 `setArchived(true)`，
命令名也是 `Mark as mastered (archive)`。新增一套独立状态会和上游语义打架。

文件：`src/reader-ui.ts`。

### 4. 启动时恢复的笔记补一次高亮刷新

`rebuildIndex()` 不刷新已渲染的视图，于是启动时被工作区恢复的那篇笔记在索引就绪前就渲染完了，
要手动重开才看得到高亮。现在 layout-ready 后重建索引完成时补调一次 `refreshAllViews()`。

文件：`src/main.ts`。

### 5. 高亮模式：一键切换启用的词典

状态栏多了一个模式按钮（`layers` 图标 + 当前模式名）。点开是菜单：

- 每个已保存的模式（打勾表示当前）；
- 「全部词典」——把所有词典的开关恢复为开；
- 「保存当前为模式…」——把当前各词典的开关拍成快照，命名后立即启用。

命令面板里还有两个入口：`切换到下一个高亮模式`、`把当前词典开关保存为高亮模式…`（键盘可用，手机也行）。
设置 → Lexis → 高亮 → 「高亮模式」里可以启用/删除已保存的模式。

设计取舍：模式就是**词典开关的快照**，切换时直接改各词典的 `highlight` 字段，
沿用现成的 `highlightVisibleForEntry()` 判定和 `refreshAllViews()` 刷新，不重建索引，
所以在几千词条的库上切换也是瞬时的。第一次保存模式时，会先把当前状态存成「默认」，方便切回去。

文件：`src/highlight-profiles.ts`（纯函数 + 5 项单测）、`src/highlight-profile-runtime.ts`、
`src/highlight-profile-command.ts`、`src/status-bar.ts`、`src/settings-highlight-section.ts`。

### 6. 只在指定文件夹高亮

设置 → Lexis → 高亮 → 范围里新增「只在以下文件夹高亮」，每行或逗号分隔，留空表示全库。
只作用于自动高亮，手动查词不受影响。判定在三个入口处：阅读模式后处理、实时预览装饰、`refreshAllViews()`。

文件：`src/highlight-engine.ts`、`src/highlight-profile-runtime.ts`（`highlightAllowedAt`）。

### 7. 每本词典的「在哪些文件夹显示/隐藏」

词典编辑弹窗（设置 → Lexis → 词典与词源 → 点词典名或铅笔）里新增两项：

- **只在以下文件夹显示**：留空=不限；子文件夹自动包含。
- **在以下文件夹隐藏**：优先级高于上面那条。

两个字段都是文件夹 chip 列表，输入框带模糊搜索下拉，回车或选中即添加，点 chip 上的 × 删除。

数据落在 `DictionarySetting.showIn` / `hideIn`。判定在 `dictionaryVisibleIn()`（纯函数 + 5 项单测）：
隐藏优先于显示；拿不到笔记路径（浏览器、PDF 提取）时不限制，避免误伤。
文档路径从三个入口传进 `highlightVisibleForEntry()`：阅读模式后处理、实时预览装饰、`refreshAllViews()`。

已知边界：PDF / EPUB / Canvas / Excalidraw 的入口拿不到稳定文档路径，这几处暂不受该规则约束。

### 8. 文件夹输入改成可搜索的 chip 编辑器

「只在以下文件夹高亮」原来是多行文本框，现在和其它文件夹字段一致：输入即模糊搜索、下拉选择、chip 展示、点 × 删除。

### 9. 高亮面板（模式 + 词典双栏）

`Lexis: 打开高亮面板（模式与词典）` 命令、左侧 ribbon 的 layers 图标、状态栏的模式按钮，三处都能打开同一个面板：

- 左栏列模式：`全部词典` 和所有已保存模式，点一下即切换；当前模式高亮显示，并标注它启用了几本词典。
- 右栏列词典：勾选框直接改当前高亮开关，**即时生效并写盘**；词典名下面会显示它的显示/隐藏范围。
- 当前开关与所选模式不一致时，左栏出现「更新『模式名』」和提示，可选更新该模式，或用「保存当前为模式…」另存；选中的模式也能删除。
- 响应式：宽度不足 520px 时两栏自动上下堆叠，手机上从命令面板唤出即可。

文件：`src/highlight-panel.ts`、`src/highlight-profile-runtime.ts`、`src/status-bar.ts`、`styles.css`。

### 10. 被模式关掉的词条不再弹卡

以前高亮关掉只是把 span 调成透明，鼠标划过去仍会弹卡。现在 `wrapMatchesInElement()` 与实时预览的装饰在生成阶段就跳过不可见词条（`highlightVisibleForEntry` 返回 false），
留纯文本，既不弹卡也不占事件。归档（已掌握）不受影响——它仍然保留悬停，因为那是恢复入口。

### 11. 悬浮卡里的标题字号收一档

卡片宽度只有 460px，主题的 H1/H2 显得过大。`styles.css` 里对 `.lexis-popover-body .markdown-rendered` 下的标题做了缩放（1.35 / 1.18 / 1.06 em），主题的其余样式不变。

### 12. 每篇笔记只高亮第一次出现

设置 → Lexis → 高亮 → 范围里的「每篇只高亮第一次出现」开关（默认关）。

- **阅读模式**：不再逐块处理，而是把整篇 `.markdown-preview-sizer` 的 DOM 重扫一次（250ms 去抖），
  按文档顺序只包第一个命中，所以分节渲染、懒加载都不会让顺序错乱。
- **实时预览**：CM6 只能拿到可视区域的匹配，所以先用 `firstMatchOffsets()` 把整篇 doc 扫一遍，
  得到每个词条首次出现的字符偏移（按 doc 版本缓存在 `WeakMap` 里），只有偏移等于首次位置的匹配才加装饰。
- **范围之外**：PDF / EPUB / Canvas 仍按原来的逐处高亮，因为它们的内容不在 Obsidian 的 doc 模型里。
- 切开关时调 `refreshAllViews()`：阅读模式整体重扫，实时预览派发刷新 effect。

文件：`src/highlight-once.ts`（纯函数 + 4 项单测）、`src/highlight-engine.ts`、`src/settings-highlight-section.ts`。

### 13. 选区药丸：查词预览 + 可自定义按钮

- 新增 `lookup` 动作（🔍）：只对已收录的词出现，点击直接在选区旁弹出卡片，不打开笔记。
- 药丸按钮从"三选一顺序"（6 种排列）改为**可增删的有序列表** `selectionPillActions`：
  设置 → 阅读交互 → 勾选要显示的动作，用上下箭头调顺序；全部关掉时选中文字不再弹药丸。
- 旧设置自动迁移：没存过列表时按原来的 `selectionPillOrder` 还原，`selectionPillOrder` 仅作迁移用。
- 各动作的显示条件：`lookup` 仅已收录；`dictionary` 仅在多词典且未收录时出现；`add` 已收录时是"打开笔记"（手动模式改为预览）。

文件：`src/selection-pill-order.ts`（`normalizePillActions` + 4 项单测）、`src/reader-interactions.ts`、
`src/settings-selection-pill.ts`、`src/settings-reader-section.ts`。

### 14. 进入文件夹自动切模式

模式可以带一组 `folders`（面板里选中模式后，在左栏下方添加文件夹 chip）：

- 笔记落在某个模式的文件夹里（含子文件夹）时，自动按该模式的词典列表渲染；多个命中取最长前缀。
- 不在任何文件夹里时，退回手动选中的模式；手动模式为「全部词典（全开）」时不额外过滤。
- 判定按**每篇笔记的路径**做，不依赖全局 activeProfileId，所以分屏里两边各用各的模式。
- 状态栏名字会显示「自动：某模式」，切到该文件夹里的笔记时自动更新。
- 模式生效时它的词典列表说了算，不再看各词典自己的开关；面板右侧的勾选只影响手动/基准状态（面板底部有说明）。

文件：`src/highlight-profiles.ts`（`profileForFolder` / `effectiveProfile` + 3 项单测）、
`src/highlight-engine.ts`、`src/highlight-profile-runtime.ts`、`src/highlight-panel.ts`。

### 15. 词条快速搜索

命令 `Lexis: 搜索词条（快速跳转）` 打开一个搜索面板：

- 模糊匹配标题与别名（`prepareFuzzySearch`），空查询按标题排序；
- 按文件合并别名，行尾显示所属词典；归档词条带「归档」角标；
- `↑↓` 选择、回车/点击打开（行内词条会跳到它在源文件里的位置）、`Esc` 关闭；
- 手机上从命令面板唤出即可用，列表高度限制在 52vh 内滚动。

文件：`src/quick-search.ts`、`src/highlight-profile-runtime.ts`（`openQuickSearch`）。

### 16. 单篇忽略高亮（持久化）

命令 `Lexis: 本笔记忽略 Lexis 高亮` 切换当前笔记 frontmatter 里的 `lexis-ignore`：

- 写入后整篇不参与自动高亮，并随笔记同步、重开、手机上一致；
- 判定在 `highlightAllowedAt()` 入口，阅读模式、实时预览、`refreshAllViews()` 三个面一起生效；
- 值接受 `true` / `1` / `"true"` / `"yes"`，其它一律视为未忽略。

文件：`src/note-ignore-state.ts`（纯函数 + 3 项单测）、`src/note-ignore-command.ts`、
`src/highlight-profile-runtime.ts`。

### 17. 模式健壮性

- **模式漏掉词典**：面板里选中某模式时，会列出"本模式没覆盖 N 本词典"并提供「全部加入此模式」，避免新增词典在切模式后静默消失。
- **同名词条**：新命令「查找同名词条」列出跨词典重复的标题（大小写与全半角不敏感），标出当前实际生效的文件，点一行打开。
- **「不套用模式」语义改对**：原来的「全部词典（全开）」会把你有意关掉的词典重新打开。现在 `activeProfileId` 为空表示"按各词典自己的开关"，首次切模式前会记录基准 `dictionaryBaseline`，之后再切回来是还原而不是全开。

文件：`src/highlight-profiles.ts`、`src/highlight-profile-runtime.ts`、`src/highlight-panel.ts`、
`src/duplicate-titles.ts`（+2 项单测）、`src/duplicate-modal.ts`、`src/settings-dictionaries.ts`。

### 18. 性能测量与实测结果

`scripts/perf.mjs` 用真实库跑插件的 CPU 热路径（不含 Obsidian 界面）：

```powershell
node scripts/perf.mjs "F:\workspace 2026\perf OB\OB 3D"
```

2026-11-30 在 OB 3D 的副本上（355 个词条文件、1,786 个键、1,308 篇正文、10.8 MB）：

| 指标 | 数值 |
| --- | --- |
| 匹配正则构建 | 4 ms（15,293 字符） |
| 单篇扫描 平均 / p95 / 最大 | 1.44 / 4.87 / 34.95 ms |
| 「每篇一次」扫描 平均 / p95 / 最大 | 1.47 / 5.15 / 34.72 ms |
| 全库累计匹配 | 15,515 处 |
| 同名词条 | 0 组 |

结论：常规笔记（p95 < 5ms）无感；90KB 级长笔记约 35ms，实时预览里每次输入都会重算，因此
「每篇只出现一次」对超过 200,000 字符的 doc 直接退回"逐处高亮"，避免输入卡顿。

副本位置：`F:\workspace 2026\perf OB\OB 3D`（只保留 lexis 一个插件，`writeDiagnosticsOnStartup: true`）。
在 Obsidian 里用「打开其他库 → 打开文件夹作为库」打开它，会把 `Lexis-data/diagnostics.json` 写出来，
包含索引耗时、视图刷新耗时与每篇匹配数。

### 19. 悬浮卡「预览大纲」

悬浮卡顶部栏（`.lexis-popover-head`）固定标题与工具按钮，「目录」与其它操作按钮在向下翻阅正文时始终置顶；
下方舞台（`.lexis-popover-stage`）在宽屏桌面卡片左侧常驻大纲细栏（124px），列出词条正文里的 H2–H3（可在设置里改到 H4），
点节点在卡片滚动区 `.lexis-popover-scroll` 里平滑滚过去并短暂高亮，滚动正文时同步高亮当前小节。

- **只在卡片正文里取标题**：`renderNoteInto()` 现在把正文包进 `.lexis-note-body`；
  「相关词条」「出现位置」在它外面，不会变成节点。标题从渲染后的 DOM 读，`compactSections()`
  删掉的空小节不会留下点了没反应的节点。
- **窄屏退化**：桌面端默认卡宽 560px，开箱即能容纳 124px 细栏；卡片被拖窄到 520px 以下时，细栏换成顶栏右侧「目录」按钮 + 磨砂浮层列表；
  移动端不设固定宽度、卡片贴合屏幕宽度（自动夹到视口内），始终用「目录」按钮，不显示左侧细栏。
  拖拽改变卡片宽度跨过 520px 时会自动互换（`ResizeObserver`，随卡片 `Component` 卸载清理）。进入行内编辑时自动收起大纲，保存后重建。
- **跳转与层级**：按实际最浅层级归一化缩进与字重（H2 粗体主节点、H3/H4 缩进加左侧细线），无卡片边框；
  用标题相对 `.lexis-popover-scroll` 的偏移算 `scrollTop`，没有用 `scrollIntoView`，重名标题按 DOM 下标定位。
- **行内标记**：标题行尾写 `{outline}` 或 `{outline: 老康}`（自动保留行尾的 Obsidian `^block-id`）。默认显示全部标题；
  一旦这篇笔记里有任一候选标题带标记，就只显示带标记的节点（`collectOutline()` 一处控制）。显示名只影响大纲，正文标题仍是原标题。
- **剥标记**：`highlightElement()` 的后处理器与 `renderNoteInto()` 兜底按整条标题末尾反向剥 `{outline...}` 再高亮，
  阅读视图和卡片都看不到标记（兼容含行内格式的多节点标题）；剥之前把「是否标记 / 显示名」记在 `heading.dataset.lexisOutline` 上。
- **标记命令**：「切换此标题的预览可见性（大纲标记）」。光标在标题行（`/^#{1,6}\s/`）时才可用，
  桌面注册进编辑器右键菜单，手机可用命令面板。命令不带显示名；要改名字直接编辑行尾即可。
- **设置**：「悬浮与划词」里的「悬浮卡显示预览大纲」（默认开）与「大纲层级」（H2 / H2–H3 / H2–H4，默认 H2–H3）。

文件：`src/outline-model.ts`（纯函数 + 10 项单测 `tests/outline-model.test.mjs`）、
`src/popover-outline.ts`、`src/outline-command.ts`、`src/popover-editor.ts`、`src/reader-content.ts`、`src/reader-ui.ts`、
`src/highlight-engine.ts`、`src/highlight-profile-runtime.ts`、`src/custom-commands.ts`、
`src/settings-reader-section.ts`、`src/types.ts`、`src/default-settings.ts`、`styles.css`。

注意：`src/main.ts` 已到 500 行上限，本次没有改它——新命令由 `custom-commands.ts` 注册，
右键菜单也在 `customCommands()` 里顺手挂上。

### 20. 面板空白修复（`t` 丢失 `this`）

**症状**：高亮面板打开后只有标题和一片空白，`modal` 高度停在 100px。

**根因**：宿主的 `t` 是原型方法 `t(key, vars) { return this.i18n ? this.i18n.t(key, vars) : key; }`。
只要把它当值取出（`const t = this.host.t` 或 `t: host.t`），调用时 `this` 就不再是插件实例，
第一次 `t("panel.modes")` 就抛 `TypeError: Cannot read properties of undefined (reading 'i18n')`，
`render()` 在首行中断，只剩 `modal-title` 和空的 `.lexis-panel`。

**同一 bug 波及三个弹窗**，不止高亮面板：

| 位置 | 表现 |
| --- | --- |
| `src/highlight-panel.ts` `render()` | 高亮面板空白 |
| `src/quick-search.ts` `onOpen()` / `renderList()` | 快速搜索空白 |
| `src/duplicate-modal.ts` `onOpen()` | 同名词条空白 |
| `src/highlight-profile-runtime.ts` `t: host.t` ×2 | 上两个弹窗的 host 也丢绑定 |

**修复**：一律改成箭头包装 `(key, vars) => host.t(key, vars)`，保留调用时的 `this`。
`t: host.t` 这类"作为值传进对象字面量"的写法同样会丢绑定，因为调用点变成那个字面量对象。

**排查经验**：这类问题在 jsdom/无头浏览器里复现不出来——测试 fixture 的 `t` 是无状态闭包。
只有真实 Obsidian 的插件实例才会暴露。复现办法见 `docs/handoff-panel-fix.md`。

### 21. 大纲短文误判最后一段

`src/popover-outline.ts` 的 `syncActiveFromScroll()` 原来只看"是否到底"。
正文短到不需要滚动时，`scrollTop(0) + clientHeight === scrollHeight` 恒成立，
于是「例句」这类最后一项总是被标成当前小节。现在先判断 `scrollHeight > clientHeight + 4`
（真的能滚动），再判到底，短文停在第一段。

### 22. 划词药丸的图标化与外观自定义

针对「打开」入口文字过长、希望对按钮和外观有更多控制，做了三件事：

- **「打开/已收录」按钮图标化**：`reader-interactions.ts` 的 `addB` 默认只显示 📖 图标
  （设置里「按钮只显示图标」可关闭，关闭后恢复「📖 已有，打开」文字）。图标态下用 `title`/`aria-label`
  保留「打开/预览」提示，hover 可读。
- **按钮显隐与顺序**：本就支持（设置 →「划词药丸」→ 各按钮开关 + 上下箭头），本次把这一组放进
  独立的「划词药丸」小标题下，更好找；关掉「设为别名（🔗）」即从工具栏消失。
- **外观自定义**（`settings.selectionPill*`）：
  - `selectionPillIconOnly`（默认 true）：按钮只显示图标；
  - `selectionPillDividers`（默认 true）：按钮间分隔线开关；
  - `selectionPillColor`（默认空 = 跟随主题强调色）：自定义药丸底色，按亮度自动选黑/白前景（`pillTextColor()`）；
  - `selectionPillOpacity`（0.4–1，默认 1）：背景不透明度，只影响底色不影响文字。

文件：`src/settings-selection-pill.ts`（新增 `addSelectionPillStyle`）、`src/reader-interactions.ts`、
`src/selection-pill-position.ts`（`pillTextColor`）、`src/types.ts`、`src/default-settings.ts`、`src/custom-i18n.ts`、`styles.css`。

### 23. 概念义项（第 1 期：解析 + 阅读视图）

一个「概念」（如「概念 A」）可以挂多个「义项」（如「概念A·尼采」「概念A·海德格尔」），
义项各自独立成篇、标题自带语境，**永不同名**。词「概念 A」仍 1:1 映射到概念笔记，
所以高亮/复习/统计逻辑完全不变；只是在概念笔记正文里多一张「义项导航」。

**写法**（放正文、不塞 frontmatter，符合本分支习惯）——在概念笔记里放：

````
```lexis
senses
[[概念A·尼采]] 尼采
[[概念A·海德格尔]] — 海德格尔
[[概念A·柏拉图|柏拉图（理念论）]]
```
````

- 每行取第一个 `[[链接]]`；短名优先级：`|显示名` > 行尾文字 > 链接目标；
- 目标按首次出现去重，忽略空行与无链接行；
- 短名若形如「<概念标题>·xxx」会自动去前缀只留 `xxx`。

**本次实现（第 1 期）**：
- `src/concept-senses.ts`：纯函数 `isSensesSource / parseSensesBlock / senseLabel`（带单测 `tests/concept-senses.test.mjs`）；
- `src/concept-senses-view.ts`：`renderConceptSenses()` 把义项渲染成一列可点卡片（短名 + 首段摘要 + 「阅读 →」），
  点卡片在新标签打开该义项；链接失效显示「找不到」；
- `src/reader-ui.ts` 的 `renderLexisBlock` 新增 `senses` / `义项` 分支；
- `styles.css` 加 `.lexis-senses*` 卡片样式；`src/custom-i18n.ts` 加 `senses.*` 文案（中英成对）。

**第 2 期（已完成）——悬浮卡里的「概览 / 义项」标签页**：
- `src/concept-popover-tabs.ts`：`attachConceptTabs()` 在浮层顶部挂一行标签（概览 + 各义项短名），
  点标签在**同一浮层内**把正文换成对应义项（复用 `renderNoteInto` 重渲染 + 重挂大纲），
  点「概览」返回；切到义项时收起「相关词条 / 出处 / 已掌握」等概念专属区块。
- `src/reader-ui.ts` 的 `showPopover`：渲染前先 `extractSenses(await cachedRead(file))`（剥离代码块**之前**），
  有义项才建标签行；**无义项的概念卡完全走原路径**。带义项的概念卡暂不挂"行内编辑"（避免切换时编辑错文件）。
- `src/concept-senses.ts` 新增 `extractSenses()`（从整篇 markdown 取 senses 块），带单测。
- `styles.css` 加 `.lexis-concept-tabs / .lexis-concept-tab` 样式；`src/custom-i18n.ts` 加 `senses.overview`。

已知取舍：带义项的概念卡在悬浮层里不做行内编辑；概念概览里的义项既能在阅读视图看卡片，也能在悬浮层用标签切换。

**P1（已完成）——新建义项命令 + 反向链接**
- 命令「为当前概念新建义项…」(`src/concept-sense-command.ts`)：对当前 Markdown 笔记弹输入框填义项标签 →
  在**同目录**建《概念A·标签》骨架 → 自动把 `[[概念A·标签]] 标签` 追加进概念正文的 senses 块（没有块就新建）。
  纯函数 `appendSenseToBlock()`（在 `concept-senses.ts`，带单测）负责"追加/新建块/查重"。
- 反向链接 (`src/concept-backlink.ts`)：阅读视图里，义项笔记顶部出现「属于概念：概念A」胶囊，可点回概念。
  反查靠"义项标题分隔符前缀 = 概念标题" + 读概念正文用 `extractSenses` 核对（**不能**用 `resolvedLinks`，
  因为 senses 块里的链接在代码块内、Obsidian 不统计）。
- 在 `custom-commands.ts` 里注册（`main.ts` 已到 500 行上限，故命令与 post-processor 都从这里挂）。

### 24. 插件身份改名（与原版区分）

`manifest.json` 的 `id` 改为 `lexis-custom`、`name` 改为「Lexis 定制版」，用于和上游原版 Lexis 明确区分（原版同为 `id: lexis`）。
- `install.ps1` 改为**从 manifest 读取 id** 作为插件目录名（`plugins/<id>`）与备份前缀，改名后无需再手改脚本（脚本保持 ASCII-only）。
- OB3D 副本（`F:\workspace 2026\perf OB\OB 3D`）已迁移：插件目录 `plugins/lexis` → `plugins/lexis-custom`（`data.json` 设置随目录保留），
  `community-plugins.json` 启用项改为 `lexis-custom`，学习数据 `Lexis-data` 不变。
- 其它库（真实库 `F:\Obsidian blender\OB 3D`、测试库等）仍为旧 `id: lexis`；要一并切换需各自做同样的目录改名与启用项迁移。
- 注意：`dataFolder` 仍用共享的 `Lexis-data`；只有在**同一个库同时安装原版和定制版**时，才需要把它改成独立的 dataFolder。

### 25. 预览卡片整体缩放

设置「阅读与交互 → 预览卡片缩放」：滑条 70%–140%（默认 100%），对整张悬浮卡做整体 `transform: scale()`，字号、内边距、按钮一起缩放。
- 设置项 `settings.popoverScale`；纯函数 `normalizePopoverScale()`（`src/popover-scale.ts`，带单测）。
- `applyPopoverAppearance()` 写入 CSS 变量 `--lexis-popover-scale`；`styles.css` 的 `.lexis-popover` 用 `transform: scale(...)`、`transform-origin: top left`（定位不受影响）。
- 拖拽改宽度的换算按缩放比例修正（`offsetWidth` 布局像素 / `scale`），避免缩放后拖拽错位。

### 26. 设置界面改为左侧竖排导航

把原来的横向 6 标签改成**左侧竖排导航（14 页 / 5 组）+ 右侧单页卡片**：
- 分组：基础（常规/移动端）、内容（词典与来源/内联词条/新建与模板/收录与配色）、阅读（高亮/悬浮卡/划词药丸/出处与备注）、复习（复习与调度）、系统（数据与维护/集成/帮助）。
- 每页带图标（lucide），活跃项强调色左竖条 + 浅底；导航项过多时左栏独立滚动。
- 「悬浮与划词」拆成 **悬浮卡** 与 **划词药丸** 两个独立分区（`settings-reader-section.ts` 新增 `selection-pill` 分区）。
- 复用现有分区渲染与全局搜索：搜索时隐藏左栏、结果按页显示；窄屏（<760px）自动回退为顶部横向标签。
- 模型在 `src/settings-navigation-model.ts`（`SETTINGS_TABS` 现为 14 页，含 icon/group）。导航渲染仍是 `settings-navigation.ts`，只改外壳为竖排 + 图标 + 分组标题 + 上下键导航；移除了“新建页/拖拽排序”入口（页面顺序由模型固定），重命名/折叠全部仍在左下工具区。
- 追加：右栏每页顶部显示「页面标题 + 一行说明」；切页默认把该页所有分区/分组展开；左栏为独立卡片、右栏分区为卡片，去掉拖拽小点，隐藏「新建页」加号。
- 待办：页级“已修改”圆点、每页/每卡片“重置”、搜索结果面包屑跳转并高亮目标行。

## 新增文案的位置

新增的中英文案集中在 `src/custom-i18n.ts`，由 `src/i18n.ts` 用扩展运算符并入。
这样合上游改动时几乎不会碰到 `i18n.ts` 里那几百行文案。

## 测试环境修复

`tests/plugin-lifecycle.test.mjs` 的 esbuild 插件用 `/` 判断路径，在 Windows 上匹配不到文件，
导致 7 个用例失败。已改为 `/[/\\]/`，并顺带修正从路径取模块名的写法。

## 安装到 vault

```powershell
# 构建 + 备份 + 复制，一条命令
.\install.ps1 -Vault "F:\workspace 2026\test OB\测试库"
# 已经构建过就跳过编译
.\install.ps1 -Vault "F:\vault-a","F:\vault-b" -NoBuild
```

脚本会把旧的 `main.js` / `manifest.json` / `styles.css` 备份到 `.obsidian/plugins/lexis-backup-<时间戳>/`。
装完要在 Obsidian 里 `Ctrl+R` 重载，构建产物进目录不等于已加载。

## 上游更新已禁用

插件自带的「检查更新」会从上游 release 下载并覆盖那三个文件，定制内容会全部丢失。
本分支在 `src/settings-maintenance.ts` 里默认关掉了这个入口，只保留「重载」。
确实要检查上游时，在 `<vault>/.obsidian/plugins/lexis/data.json` 里加 `"allowUpstreamUpdates": true`；
检查完记得把 `main.js` 重新装回自己的构建。

## 合上游改动的流程

```powershell
git fetch origin
git rebase origin/main     # 冲突基本集中在下面几个文件
npm test                   # 386 项，必须全绿
.\install.ps1 -Vault "<测试库>" -NoBuild
```

改动最密集、最容易冲突的文件：`src/main.ts`、`src/reader-ui.ts`、`src/highlight-engine.ts`、
`src/settings-highlight-section.ts`、`src/status-bar.ts`、`styles.css`。
新增逻辑尽量放在独立文件里（`src/highlight-profiles.ts`、`src/highlight-panel.ts`、
`src/dictionary-visibility.ts`、`src/lookup-selection.ts` 等），就是为了让这几处冲突面尽量小。