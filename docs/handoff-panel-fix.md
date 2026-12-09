# 接手文档：Lexis 高亮面板空白修复与大纲优化

最后更新：2026-12-09
仓库：`F:\workspace 2026\OB Pugins\obsidian-lexis`
测试库：`F:\workspace 2026\test OB\测试库`

---

## 一、这次接手的起点

上游会话 `ses_dd473299fffeejDJi6Jy6VgMMR`（标题「对话表现与优化点」）最后一条用户消息是：

> 之前做的那款高亮面板，也就是在阅读笔记的时候快速切换词典以及词典模式的那个面板，它目前显示是空白的，请你修复一下。然后请你判断一下，还有哪些点可以优化我们使用这款插件的体验？

那个会话在给出一份"可优化点清单"后就停了，**没有动手修**。本会话从这句开始接手。

---

## 二、已经做完的事

### 1. 修好了高亮面板空白（根因不是样式）

**根因**：宿主的 `t` 是原型方法，实现为 `return this.i18n ? this.i18n.t(key, vars) : key;`。
当代码写成 `const t = this.host.t;` 把方法取成裸引用，调用时 `this` 变成 `undefined`，
第一次 `t("panel.modes")` 直接抛 `TypeError: Cannot read properties of undefined (reading 'i18n')`，
`render()` 在第一行就中断，DOM 里只剩 `modal-title` 和空的 `.lexis-panel`，看起来就是"面板空白"。

**受影响的其实是三个弹窗**，同一个 bug：

| 文件 | 位置 | 症状 |
| --- | --- | --- |
| `src/highlight-panel.ts` | `render()` 第 67 行附近 | 高亮面板空白 |
| `src/quick-search.ts` | `onOpen()`、`renderList()` | 快速搜索空白 |
| `src/duplicate-modal.ts` | `onOpen()` | 同名词条空白 |
| `src/highlight-profile-runtime.ts` | `t: host.t` 两处 | 上面两个弹窗的 host 也丢绑定 |

**修法**：全部改成箭头包装，保留调用时的 `this`：

```ts
const t = (key: string, vars?: TranslationVars): string => this.host.t(key, vars);
// 以及对象字面量里
t: (key, vars) => host.t(key, vars),
```

关键点：`t: host.t` 这种"把方法当值放进对象字面量"的写法同样会丢绑定，
因为调用点变成了那个字面量对象，而不是插件实例。

### 2. 修好了大纲「短文误判最后一段」

`src/popover-outline.ts` 的 `syncActiveFromScroll()` 原来只看"是否滚到底"。
正文短到不需要滚动时，`scrollTop(0) + clientHeight === scrollHeight` 恒成立，
于是最后一项（比如「例句」）永远被标成当前小节。

现在先判断是否真的能滚动：

```ts
const scrollable = options.scroll.scrollHeight > options.scroll.clientHeight + 4;
const atBottom = scrollable && options.scroll.scrollTop + options.scroll.clientHeight >= options.scroll.scrollHeight - 4;
```

短文就停在第一段，不再乱高亮。

### 3. 验证结果

| 项目 | 结果 |
| --- | --- |
| `npm test` | 413 / 413 全绿 |
| `npx eslint`（本次改动的 5 个文件） | 0 error、0 warning |
| `npm run build` | 成功，main.js 858,603 字节 |
| 安装到测试库 | 已装，`main.js` / `styles.css` 的 SHA256 与构建产物一致 |

在测试库 `F:\workspace 2026\test OB\测试库` 里用真实 Obsidian 手工验收过：

- 高亮面板：双栏正常，模式行、词典勾选、切换模式、脏标记、「更新」按钮都对
- 快速搜索：列表正常，输入「间隔重复」能过滤
- 同名词条：显示「没有同名冲突」
- 悬浮卡：悬停高亮词能弹出卡片，右上角有「目录」按钮，点开浮层能列出「定义 / 要点 / 主动回忆」

---

## 三、还没做的（下一步就接这里）

### 待办 1（已解决 2026-12-09）：默认宽度 460 与阈值 520 的错配

原问题：`default-settings.ts` 里 `popoverWidth: 460`，`popover-outline.ts` 的 `NARROW_WIDTH = 520`，
开箱即用的桌面端默认看到「目录」按钮，看不到左侧细栏。

**已定方案（桌面加宽 + 移动端自适应）**：
- 桌面默认宽度改为 `560`（足以容纳 124px 细栏 + 约 410px 正文），`NARROW_WIDTH` 仍为 520，拖窄到 520 以下才退化为「目录」；
- 移动端 `applyPopoverAppearance()` 忽略固定宽度、按视口夹取（`innerWidth - 16`），始终走「目录」按钮，不显示细栏；
- 桌面窄窗口也会因视口夹取自动落到 520 以下 → 自动退化，仍是「目录」。

### 待办 2：收尾工作

- `CUSTOMIZATIONS.md` 已补第 20、21 节，但还没提交
- 工作区有未提交改动（见 `git status`），用户没说要不要 commit
- 之前开过的隔离探测实例已关；如果又开了，记得关掉
  （`Get-CimInstance Win32_Process -Filter "Name='Obsidian.exe'" | Where-Object { $_.CommandLine -match "obsidian-probe-profile" } | Stop-Process -Force`）

### 待办 3：交接清单里还没验证的点

上游会话列过一些"可优化点"，本次只修了其中最影响使用的。下面这些**还没动**：

| 项目 | 现状 | 位置 |
| --- | --- | --- |
| 英文界面顶栏避让 | 中文「目录」够用，英文三个按钮可能贴太紧 | `styles.css` 的 `has-corner-actions` 相关规则 |
| 窄屏浮层 Esc 关闭 | 已实现，但只在真实环境里点过一次 | `src/popover-outline.ts` `closeOnEscape` |
| `ResizeObserver` 卸载 | 已绑到 `Component`，但没做泄漏计数验证 | `src/popover-outline.ts` 末尾 |

---

## 四、怎么复现和验证（重要经验）

### 为什么不能只靠单测

这个 bug 在 jsdom / 无头 Chrome 里**复现不出来**。测试 fixture 里的 `t` 是无状态闭包
（`const t = (key) => key`），不读 `this.i18n`，所以怎么调都不报错。
只有真实 Obsidian 的插件实例才会暴露。

### 怎么在真实 Obsidian 里抓错误

用独立实例 + 独立 profile 开一个探测库，不要动用户的真实库：

```powershell
# 1. 建探测库，把插件和 Lexis-data 复制进去
$probe = "F:\AppCaches\Temp\opencode\lexis-probe-vault"
# 2. 用独立 user-data-dir 和调试端口启动
$profile = "F:\AppCaches\Temp\opencode\obsidian-probe-profile"
Start-Process "C:\Program Files\Obsidian\Obsidian.exe" -ArgumentList "--remote-debugging-port=9333","--user-data-dir=`"$profile`""
# 3. 通过 CDP 执行 JS、读 console 错误
node F:\AppCaches\Temp\opencode\lexis-panel-probe\eval.mjs 9333 <script.js>
```

探测脚本在 `F:\AppCaches\Temp\opencode\lexis-panel-probe\`：

| 文件 | 用途 |
| --- | --- |
| `eval.mjs` | 连 CDP，执行指定 JS 文件，回传结果和 console 日志 |
| `shot.mjs` | 连 CDP，可选先跑一段脚本，然后截图 |
| `step1.js` | 信任仓库、启用插件 |
| `step3.js` | 打开高亮面板并 dump 真实 DOM 尺寸 |
| `step4.js` | 依次打开三个弹窗，报告是否抛错 |
| `long.js` | 长词条的大纲滚动同步与跳转 |
| `narrow.js` | 460px 窄卡 → 「目录」按钮 + 浮层 |

### 踩过的坑

1. **构建产物进目录 ≠ 已加载**。`install.ps1` 复制完必须 `Ctrl+R` 重载，
   有时 `Ctrl+R` 也不生效，要用命令面板的「重新加载 Obsidian」。
2. **窗口在后台时 `requestAnimationFrame` 和 `scroll` 事件不触发**。
   用 CDP 验证滚动同步时，必须先把 Obsidian 窗口切到前台，否则测出来全是"没反应"，
   会误判成 bug。检查方法：`document.visibilityState` 应该是 `"visible"`。
3. **Obsidian 会抢回焦点**。用 win-desktop 的 `app switch` 切窗口后，
   如果用户或别的程序碰了鼠标，会返回 `USER_CONTROL`，等 10~20 秒再试，不要反复重试。
4. **屏幕坐标要按截图缩放换算**。截图返回的 `Screenshot Coordinate Scale` 是
   屏幕宽 / 截图宽，点之前必须乘回去。

---

## 五、代码地图（本次相关）

| 文件 | 作用 |
| --- | --- |
| `src/highlight-panel.ts` | 高亮面板（模式 + 词典双栏） |
| `src/highlight-profile-runtime.ts` | 模式切换、快速搜索、同名词条的入口方法 |
| `src/quick-search.ts` | 词条快速搜索弹窗 |
| `src/duplicate-modal.ts` | 同名词条弹窗 |
| `src/popover-outline.ts` | 悬浮卡大纲：细栏 / 「目录」浮层、滚动同步、跳转 |
| `src/outline-model.ts` | 大纲纯数据层：解析 `{outline}` 标记、组装节点、过滤层级 |
| `src/outline-command.ts` | 「切换此标题的预览可见性」命令 + 编辑器右键菜单 |
| `src/reader-ui.ts` | 悬浮卡主体：顶栏、舞台、滚动区、挂大纲 |
| `src/reader-content.ts` | 词条正文渲染，包 `.lexis-note-body` |

---

## 六、常用命令

```powershell
cd "F:\workspace 2026\OB Pugins\obsidian-lexis"

npm test                              # 413 项单测
npx tsc --noEmit                      # 类型检查
npm run build                         # 类型检查 + 生产构建
.\install.ps1 -Vault "F:\workspace 2026\test OB\测试库" -NoBuild   # 安装到测试库
```

装完在 Obsidian 里重载（命令面板 →「重新加载 Obsidian」）。

---

## 七、约束（别破坏）

- `src/main.ts` 已到 500 行上限，新命令走 `src/custom-commands.ts`
- 新增文案必须成对写进 `src/custom-i18n.ts`（中文 + 英文），不要散落到别处
- 不要碰 PDF / EPUB / Canvas / 自动更新这几块
- 不要用 PowerShell 5.1 管道改源码（会破坏编码）
- 单测必须全绿才能装到测试库
