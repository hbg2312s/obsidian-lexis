# 交接：为 Lexis 悬浮卡增加可定制「预览大纲」

> 这是一份给下一个 AI 的接手说明。读完它应该能直接开工，不需要再问一遍背景。

## 0. 一句话目标

在 Obsidian 的 Lexis 悬浮卡（hover 预览）里加一个侧边**节点大纲**：列出条目里的标题，点一下滚到对应小节；
卡片太窄或手机上退化成「目录」按钮。作者可以用行内标记挑选"关键节点"，不标记时显示全部标题。

## 1. 仓库与工作方式

- 仓库：`F:\workspace 2026\OB Pugins\obsidian-lexis`（分支 `custom`，当前 HEAD `a860142`，版本 1.17.30）
- 基线：`npm run typecheck` 干净，`npm test` 403 项全绿（75 个测试文件）
- 构建：`npm run build`（tsc + esbuild 产出 `main.js`）
- 安装：`.\install.ps1 -Vault "F:\workspace 2026\test OB\测试库"`（自动备份，`-NoBuild` 跳过编译）
- 生效：装完必须在 Obsidian 里 `Ctrl+R` 重载，**装进目录不等于已加载**
- 改动说明写在仓库根 `CUSTOMIZATIONS.md`，每一节对应一个特性，新特性请续写第 19 节

### 硬约束（仓库自带的测试会拦）

1. **单个源码文件 ≤ 500 行**（`tests/source-size.test.mjs`）。`src/main.ts` 已经顶到 500 行，
   新命令一律加到 `src/custom-commands.ts`，插件方法用 `src/highlight-profile-runtime.ts`
   这类 descriptor mixin 提供，不要往 main.ts 里塞。
2. **所有新文案放 `src/custom-i18n.ts`**（zh + en 成对），不要改 `src/i18n.ts` 的大段内容。
3. **行尾必须是 LF**，`.gitattributes` 已设 `eol=lf`。
4. **不要用 PowerShell 的 `Get-Content`/`Set-Content` 管道去改 `.ts`/`.css`**：PS 5.1 会按 GBK 读 UTF-8，
   实测把正则 `/[,，；]/` 写成了乱码导致构建失败。改代码请用编辑器/Edit 工具。

## 2. 已确定的产品设计（用户已拍板）

1. **默认显示全部标题**；渐进规则：一旦这篇笔记里出现任何行内标记，就**只显示被标记的节点**。
   （如果后续用户改主意要"永远全部"，只改 `collectOutline()` 一处。）
2. **行内标记**写在标题行末尾：`## 康德 {outline}`，可带显示名 `## 康德 {outline: 老康}`。
   标记要能从渲染后的标题里剥掉，不能出现在阅读视图或卡片正文里。
3. **布局**：桌面用卡片左侧常驻细栏（约 96–110px）；卡片宽度 < 520px 或移动端，退化成右上角
   「目录」按钮 + 卡内浮层列表。两种壳共用同一份节点数据。
4. **交互**：点节点 → 在卡片滚动容器内平滑滚到该标题，并短暂高亮（约 1 秒）。
5. **范围**：只覆盖词条正文的标题；卡片后面追加的「相关词条」「出现位置」不算节点。
6. 标题层级默认 H2–H3（H1 通常是词条标题，已经在卡片头部显示，避免重复），深度可配。

## 3. 代码地图（改哪里）

| 位置 | 作用 | 本次要做的事 |
| --- | --- | --- |
| `src/reader-content.ts` → `renderNoteInto()` | 悬浮卡正文渲染入口（去 frontmatter、去 dataview/lexis 代码块、渲染 Markdown） | 把正文包进一个 `.lexis-note-body` 容器，作为大纲的边界 |
| `src/reader-ui.ts` → `showPopover()` | 组装卡片：标题、角按钮、meta、`body`、`contentEl`、相关词条、出现位置 | 渲染完成后挂载大纲；行内编辑保存后的 `render` 回调里也要重建 |
| `src/highlight-engine.ts` | 阅读模式/实时预览的 Markdown 后处理器 | 注册一个剥离 `{outline}` 标记的后处理器（或复用现有链路） |
| `src/custom-i18n.ts` | 自定义文案 | 新增键 |
| `src/custom-commands.ts` | 自定义命令集中注册（main.ts 只留一行循环） | 加「切换此标题的预览可见性」命令 |
| `src/highlight-profile-runtime.ts` | 插件方法 mixin | 提供命令需要的 `toggleOutlineMarker()` 等 |
| `styles.css` 末尾 | 面板/搜索/同名弹窗样式已在这里 | 加大纲样式 |

新增模块建议：

- `src/outline-model.ts`（**纯函数，可单测**）：
  - 解析标记：`parseOutlineMarker(headingText): { marked: boolean; label?: string }`
  - 组装节点：输入 `{ level, text, element? }[]`（或 level+text），输出带层级、显示名、是否标记的节点数组
  - 过滤/排序规则（含"有标记则只留标记"）也放这里，便于测试
- `src/popover-outline.ts`（UI，不做单测）：
  - 从 `.lexis-note-body` 收集标题（**从渲染后的 DOM 拿，不要从源码解析**，避免空标题/渲染差异）
  - 渲染细栏或「目录」按钮
  - 滚动定位：容器是 `.lexis-popover-scroll`，用标题相对容器的 offset 计算 `scrollTop`，不要用 `scrollIntoView`
    直接滚窗口
  - 点击后给目标标题加一个 `is-flash` 类，`setTimeout` 移除

## 4. 实现顺序（建议照这个来）

1. `renderNoteInto()` 加 `.lexis-note-body` 包裹（确认 `review-card`、`library-preview` 等其它调用方不受影响）。
2. `outline-model.ts` + 单测（覆盖：无标记=全部；有标记=只留标记；`{outline: 名}` 取显示名；层级缩进；重复标题保留顺序）。
3. `popover-outline.ts`：先做桌面细栏 + 点击滚动；确认 hover 卡片里能用。
4. 窄屏/移动端退化：`Platform.isMobile` 或 `popoverWidth < 520` 时改渲染「目录」按钮 + 浮层列表。
5. 标记命令：
   - 光标所在行是标题（`/^#{1,6}\s/`）才可用（`checkCallback`）；
   - 切换行尾的 `{outline}` / `{outline: 名}`；
   - 注册到 `editor-menu`（桌面右键）＋命令面板（手机可用）。
6. 剥离标记：渲染后把标题文本里的 `{outline...}` 去掉（卡片和阅读视图都要）。
7. 设置项：`settings.popoverOutline`（默认 true）、`settings.outlineDepth`（2/3/4，默认 3），
   加到 `settings-reader-section.ts` 的「悬浮与划词」里。
8. `CUSTOMIZATIONS.md` 第 19 节；跑 `npm test` + 构建 + 安装到测试库，交给用户验收。

## 5. 验收清单

1. 悬停任意有标题的词条 → 卡片左侧出现大纲，顺序与正文一致，H3 有缩进。
2. 点击节点 → 卡片内平滑滚到对应小节，目标标题短暂高亮。
3. 卡片拉窄（或手机端）→ 大纲变成「目录」按钮，点开是列表，点条目能跳。
4. 在标题行执行「切换此标题的预览可见性」→ 行尾出现 `{outline}`；卡片里该标记不可见。
5. 同一篇里标了两个标题 → 大纲只剩这两个；删掉标记 → 恢复全部。
6. `{outline: 老康}` → 大纲显示「老康」，正文标题仍显示「康德」。
7. 打开无关笔记、重建索引、切模式后大纲仍正常。
8. `npm test` 全绿；`Lexis: 写入运行时诊断` 的 `Lexis-data/diagnostics.json` 里索引数据正常。

## 6. 已知坑（前人踩过，别重踩）

- **卡片滚动容器包含头部**（标题/按钮/标签），跳转要减去 body 相对容器的偏移，否则每次偏几十像素。
- **`compactSections()` 会删掉空小节**，所以大纲必须从渲染后的 DOM 取；从源码算会出现点了没反应的节点。
- **重名标题**（两个「定义」）必须用 DOM 顺序索引定位，不能用标题文本当 key。
- **高亮与大纲都改 DOM**：顺序固定为 渲染 → 去空标题 → 高亮 → 大纲；标题里若被包进 `.lexis-hl`，大纲取文本时要兼容。
- **行内编辑**（`popoverEditMode`）保存后会重新渲染卡片，大纲必须在同一条 `render` 回调里重建。
- **桌面验收**：会话若为 `collaborate` 档，不能点鼠标；用 `inspect_window(view="controls")` 拿控件中心再
  `click_control`，**不要用截图估坐标**（缩放开销会让坐标差几十像素）。需要真实拖拽/输入时请用户开 `full`。
- **观察状态用文件**：`data.json`、frontmatter、`Lexis-data/diagnostics.json` 比截图可靠。

## 7. 不要做的事

- 不要动 PDF/EPUB/Canvas 的文件夹规则（用户明确说先不做）。
- 不要恢复上游自动更新入口（已在 `settings-maintenance.ts` 默认关闭，`allowUpstreamUpdates` 才开）。
- 不要在 `main.ts` 里加命令/长逻辑（500 行上限）。
- 不要在没跑 `npm test` 的情况下提交。
- 不要重排大文件行尾或整文件格式化，diff 会失控。

## 8. 交给谁验收

用户会自己在 Obsidian 里点。交付时给出：改动文件清单、`npm test` 结果、安装路径、
以及 3 条最短验收步骤（悬停看大纲 → 点节点跳转 → 标记后只看标记）。
