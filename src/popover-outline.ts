"use strict";

import { setIcon, type Component } from "obsidian";
import { collectOutline, type OutlineNode } from "./outline-model";

type Translate = (key: string, vars?: Record<string, string | number | boolean>) => string;

export interface PopoverOutlineOptions {
  /** 卡片根节点 .lexis-popover（挂载状态类与清理句柄）。 */
  popover: HTMLElement;
  /** 正文与侧栏共用的内容舞台 .lexis-popover-stage（固定在顶栏下方）。 */
  stage: HTMLElement;
  /** 卡片的滚动容器 .lexis-popover-scroll（跳转只滚它，不滚整个窗口）。 */
  scroll: HTMLElement;
  /** 正文容器：优先传 .lexis-note-body，标题只从这里取。 */
  content: HTMLElement;
  /** 顶栏右侧按钮容器。窄屏时「目录」按钮挂在这里。 */
  corner: HTMLElement;
  /** 随悬浮卡生命周期一起销毁的组件，用来在关闭卡片时断开 ResizeObserver。 */
  component?: Component;
  t: Translate;
  /** 大纲最深到几级标题（2/3/4）。 */
  depth: number;
  /** 卡片设定宽度，量不到实际宽度时用它兜底。 */
  width: number;
  isMobile: boolean;
}

/** 卡片窄于这个宽度（或移动端）时，细栏退化成右上角「目录」按钮。 */
const NARROW_WIDTH = 520;

interface OutlineHostElement extends HTMLElement {
  __lexisOutlineCleanup?: () => void;
  __lexisOutlineComponent?: Component;
}

function hostingWidth(popover: HTMLElement, fallback: number): number {
  const width = popover.getBoundingClientRect().width;
  return width > 0 ? width : Math.max(260, Number(fallback) || 560);
}

/** 拆掉悬浮卡当前挂载的大纲（进入行内编辑或销毁卡片时调用）。 */
export function clearPopoverOutline(popover: HTMLElement): void {
  const host = popover as OutlineHostElement;
  host.__lexisOutlineCleanup?.();
  host.__lexisOutlineCleanup = undefined;
  host.classList.remove("has-outline", "has-outline-toggle", "is-outline-open");
}

function createList(
  parent: HTMLElement,
  nodes: readonly OutlineNode[],
  baseLevel: number,
  activeIndex: number,
  onPick: (node: OutlineNode, index: number) => void,
): HTMLButtonElement[] {
  const list = parent.createDiv({ cls: "lexis-popover-outline-list" });
  const buttons: HTMLButtonElement[] = [];
  nodes.forEach((node, index) => {
    const item = list.createEl("button", { cls: `lexis-popover-outline-item is-level-${node.level}` });
    item.type = "button";
    item.dataset.depth = String(Math.max(0, Math.min(2, node.level - baseLevel)));
    if (index === activeIndex) item.classList.add("is-active");
    item.setAttribute("title", node.text);
    item.createSpan({ cls: "lexis-popover-outline-text", text: node.text });
    item.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      onPick(node, index);
    });
    buttons.push(item);
  });
  return buttons;
}

/**
 * 在悬浮卡里挂载大纲；重复调用会先拆掉上一份（行内编辑保存后重新渲染也走这里）。
 * 没有标题、或标题都在层级范围外时什么都不挂。
 */
export function mountPopoverOutline(options: PopoverOutlineOptions): void {
  const host = options.popover as OutlineHostElement;
  clearPopoverOutline(host);

  const headings = Array.from(options.content.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6"));
  const nodes = collectOutline(
    headings.map((heading) => ({
      level: Number(heading.tagName.slice(1)) || 6,
      text: heading.textContent || "",
      marked: heading.dataset.lexisOutline === undefined ? undefined : true,
      label: heading.dataset.lexisOutline || undefined,
    })),
    { minLevel: 2, maxLevel: options.depth },
  );
  if (!nodes.length) return;

  const baseLevel = Math.min(...nodes.map((node) => node.level));
  const doc = options.popover.ownerDocument;
  const win = doc.defaultView;
  let narrow = options.isMobile || hostingWidth(options.popover, options.width) < NARROW_WIDTH;
  let activeIndex = 0;
  let rail: HTMLElement | null = null;
  let toggle: HTMLButtonElement | null = null;
  let panel: HTMLElement | null = null;
  let buttons: HTMLButtonElement[] = [];
  let observer: ResizeObserver | null = null;
  let closeOnPress: ((event: Event) => void) | null = null;
  let closeOnEscape: ((event: KeyboardEvent) => void) | null = null;
  let onScroll: (() => void) | null = null;
  let scrollRaf = 0;

  const setActive = (nextIndex: number): void => {
    if (nextIndex < 0 || nextIndex >= buttons.length) return;
    activeIndex = nextIndex;
    buttons.forEach((button, index) => button.classList.toggle("is-active", index === activeIndex));
  };

  const syncActiveFromScroll = (): void => {
    const scrollRect = options.scroll.getBoundingClientRect();
    if (!scrollRect.height) return;
    // 只有真的能滚动、且已经到底时才算最后一段；短文不需要滚动时保持第一段。
    const scrollable = options.scroll.scrollHeight > options.scroll.clientHeight + 4;
    const atBottom = scrollable && options.scroll.scrollTop + options.scroll.clientHeight >= options.scroll.scrollHeight - 4;
    if (atBottom && nodes.length > 0) {
      setActive(nodes.length - 1);
      return;
    }
    let current = 0;
    for (let i = 0; i < nodes.length; i++) {
      const heading = headings[nodes[i].sourceIndex];
      if (!heading?.isConnected) continue;
      if (heading.getBoundingClientRect().top - scrollRect.top <= 24) current = i;
      else break;
    }
    setActive(current);
  };

  const jump = (node: OutlineNode, index: number): void => {
    const heading = headings[node.sourceIndex];
    if (!heading?.isConnected) return;
    setActive(index);
    // 滚动容器在顶栏下方：用两者视口坐标之差算相对偏移，不能用 scrollIntoView。
    const scrollRect = options.scroll.getBoundingClientRect();
    const headingRect = heading.getBoundingClientRect();
    const top = options.scroll.scrollTop + headingRect.top - scrollRect.top - 8;
    options.scroll.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    heading.classList.remove("is-outline-flash");
    void heading.offsetWidth; // 连续点同一个节点时重新播放高亮
    heading.classList.add("is-outline-flash");
    win?.setTimeout(() => heading.classList.remove("is-outline-flash"), 1100);
    host.classList.remove("is-outline-open");
  };

  const clearShell = (): void => {
    if (closeOnPress) options.popover.removeEventListener("pointerdown", closeOnPress);
    if (closeOnEscape) doc.removeEventListener("keydown", closeOnEscape);
    closeOnPress = null;
    closeOnEscape = null;
    buttons = [];
    rail?.remove(); rail = null;
    toggle?.remove(); toggle = null;
    panel?.remove(); panel = null;
    host.classList.remove("has-outline", "has-outline-toggle", "is-outline-open");
  };

  const drawRail = (): void => {
    host.classList.add("has-outline");
    rail = options.stage.createDiv({ cls: "lexis-popover-outline" });
    rail.setAttribute("aria-label", options.t("outline.title"));
    const caption = rail.createDiv({ cls: "lexis-popover-outline-caption", text: options.t("outline.title") });
    caption.setAttribute("aria-hidden", "true");
    options.stage.prepend(rail);
    buttons = createList(rail, nodes, baseLevel, activeIndex, jump);
  };

  const drawNarrow = (): void => {
    host.classList.add("has-outline-toggle");
    toggle = options.corner.createEl("button", { cls: "lexis-popover-outline-toggle lexis-popover-action", attr: { type: "button" } });
    toggle.setAttribute("aria-label", options.t("outline.button"));
    toggle.setAttribute("title", options.t("outline.button"));
    setIcon(toggle.createSpan({ cls: "lexis-popover-outline-icon" }), "list");
    toggle.createSpan({ cls: "lexis-popover-outline-label", text: options.t("outline.button") });
    toggle.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      host.classList.toggle("is-outline-open");
    });
    panel = options.stage.createDiv({ cls: "lexis-popover-outline-panel" });
    panel.setAttribute("aria-label", options.t("outline.title"));
    buttons = createList(panel, nodes, baseLevel, activeIndex, jump);
    closeOnPress = (event: Event) => {
      const target = event.target as Node | null;
      // 点「目录」按钮或浮层自身时不收起，否则 pointerdown 先关、click 又打开。
      if (target && (panel?.contains(target) || toggle?.contains(target))) return;
      host.classList.remove("is-outline-open");
    };
    closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") host.classList.remove("is-outline-open");
    };
    options.popover.addEventListener("pointerdown", closeOnPress, { passive: true });
    doc.addEventListener("keydown", closeOnEscape);
  };

  const draw = (): void => {
    clearShell();
    if (narrow) drawNarrow();
    else drawRail();
  };

  onScroll = () => {
    if (!win?.requestAnimationFrame) { syncActiveFromScroll(); return; }
    if (scrollRaf) return;
    scrollRaf = win.requestAnimationFrame(() => {
      scrollRaf = 0;
      syncActiveFromScroll();
    });
  };
  options.scroll.addEventListener("scroll", onScroll, { passive: true });

  host.__lexisOutlineCleanup = () => {
    if (scrollRaf && win?.cancelAnimationFrame) win.cancelAnimationFrame(scrollRaf);
    scrollRaf = 0;
    if (onScroll) options.scroll.removeEventListener("scroll", onScroll);
    onScroll = null;
    observer?.disconnect();
    observer = null;
    clearShell();
  };

  if (options.component && host.__lexisOutlineComponent !== options.component) {
    host.__lexisOutlineComponent = options.component;
    options.component.register(() => clearPopoverOutline(host));
  }

  draw();
  syncActiveFromScroll();

  // 拖拽调整卡片宽度跨过 520px 时，细栏与「目录」按钮互换。
  if (win?.ResizeObserver) {
    observer = new win.ResizeObserver(() => {
      const next = options.isMobile || hostingWidth(options.popover, options.width) < NARROW_WIDTH;
      if (next === narrow) return;
      narrow = next;
      draw();
    });
    observer.observe(options.popover);
  }
}
