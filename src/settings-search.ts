import { fuzzyScore } from "./alias-search";
import { setSettingsSectionOpen } from "./settings-section";

export function matchesSettingsSearch(text: string, query: string): boolean {
  return query.trim().split(/\s+/u).every((part) => Number.isFinite(fuzzyScore(part, text)));
}

/** 把搜索词拆成小写词元，供高亮定位使用。 */
export function searchTerms(query: string): string[] {
  return query.trim().split(/\s+/u).filter(Boolean).map((term) => term.toLowerCase());
}

/** 在一段文本里找出所有词元出现的位置，合并重叠区间，按位置升序返回。 */
export function textMatchRanges(text: string, terms: string[]): Array<[number, number]> {
  const lower = text.toLowerCase();
  const raw: Array<[number, number]> = [];
  for (const term of terms) {
    if (!term) continue;
    let from = 0;
    while (from <= lower.length) {
      const index = lower.indexOf(term, from);
      if (index < 0) break;
      raw.push([index, index + term.length]);
      from = index + term.length;
    }
  }
  raw.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const range of raw) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([range[0], range[1]]);
  }
  return merged;
}

const HIT_CLASS = "lexis-search-hit";

/** 清掉搜索时临时插入的高亮标记（不改变文本内容）。 */
export function clearSearchHighlights(root: HTMLElement): void {
  for (const mark of Array.from(root.querySelectorAll<HTMLElement>(`mark.${HIT_CLASS}`))) {
    const parent = mark.parentNode;
    if (!parent) continue;
    parent.replaceChild(mark.ownerDocument.createTextNode(mark.textContent || ""), mark);
    parent.normalize?.();
  }
}

/** 在给定区域内，把搜索词元包进 <mark>，返回第一个命中的标记。 */
export function highlightTermsIn(root: HTMLElement, terms: string[]): HTMLElement | null {
  if (!terms.length) return null;
  const doc = root.ownerDocument;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node: Node): number {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      const tag = parent.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA" || tag === "INPUT") return NodeFilter.FILTER_REJECT;
      if (parent.closest(`mark.${HIT_CLASS}`)) return NodeFilter.FILTER_REJECT;
      if (!node.nodeValue || !textMatchRanges(node.nodeValue, terms).length) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const targets: Text[] = [];
  while (walker.nextNode()) targets.push(walker.currentNode as Text);
  let first: HTMLElement | null = null;
  for (const node of targets) {
    const ranges = textMatchRanges(node.nodeValue || "", terms);
    if (!ranges.length) continue;
    const text = node.nodeValue || "";
    const fragment = doc.createDocumentFragment();
    let cursor = 0;
    for (const [start, end] of ranges) {
      if (start > cursor) fragment.appendChild(doc.createTextNode(text.slice(cursor, start)));
      const mark = doc.createElement("mark");
      mark.className = HIT_CLASS;
      mark.textContent = text.slice(start, end);
      fragment.appendChild(mark);
      if (!first) first = mark;
      cursor = end;
    }
    if (cursor < text.length) fragment.appendChild(doc.createTextNode(text.slice(cursor)));
    node.parentNode?.replaceChild(fragment, node);
  }
  return first;
}

interface SearchOptions {
  container: HTMLElement;
  tabs: HTMLElement;
  panels: Map<string, HTMLElement>;
  sections: Map<string, HTMLElement>;
  activeTab(this: void): string;
  t(this: void, key: string): string;
  setIcon(this: void, element: HTMLElement, icon: string): void;
  onRefresh?(this: void): void;
}

/** Search reuses live controls; expansion is temporary, not a settings edit. */
export function createSettingsSearch({ container, tabs, panels, sections, activeTab, t, setIcon, onRefresh }: SearchOptions) {
  const search = container.createDiv({ cls: "lexis-settings-search" });
  tabs.before(search);
  setIcon(search.createSpan({ cls: "lexis-settings-search-icon" }), "search");
  const input = search.createEl("input", { type: "search", attr: { placeholder: t("settings.search"), "aria-label": t("settings.search") } });
  const clear = search.createEl("button", { cls: "lexis-settings-search-clear", attr: { type: "button", "aria-label": t("settings.clearSearch") } });
  setIcon(clear, "x");
  const empty = container.createDiv({ cls: "lexis-settings-search-empty", text: t("settings.noSearchResults"), attr: { role: "status" } });
  const folds = new Map<HTMLDetailsElement, boolean>();
  const crumbs = new Map<HTMLElement, HTMLElement>();

  const crumbFor = (section: HTMLElement, pageLabel: string): HTMLElement => {
    let crumb = crumbs.get(section);
    if (!crumb) {
      crumb = section.ownerDocument.createElement("div");
      crumb.className = "lexis-settings-hit-breadcrumb";
      section.parentElement?.insertBefore(crumb, section);
      crumbs.set(section, crumb);
    }
    crumb.replaceChildren();
    const page = crumb.createSpan({ cls: "lexis-settings-hit-crumb-page", text: pageLabel });
    const title = section.querySelector<HTMLElement>(".lexis-settings-section-title")?.textContent?.trim() || "";
    if (title && title !== pageLabel) {
      crumb.createSpan({ cls: "lexis-settings-hit-crumb-sep", text: "›" });
      crumb.createSpan({ cls: "lexis-settings-hit-crumb-section", text: title });
    }
    crumb.title = title && title !== pageLabel ? `${pageLabel} › ${title}` : pageLabel;
    crumb.addEventListener("click", () => {
      const terms = searchTerms(input.value);
      setSettingsSectionOpen(section as HTMLDetailsElement, true);
      clearSearchHighlights(container);
      const hit = highlightTermsIn(section, terms);
      (hit || section).scrollIntoView({ block: "start", behavior: "smooth" });
    });
    return crumb;
  };

  const refresh = () => {
    const query = input.value.trim();
    const terms = searchTerms(query);
    clear.hidden = !query; tabs.hidden = !!query;
    container.classList.toggle("is-searching", !!query);
    clearSearchHighlights(container);
    for (const handle of container.querySelectorAll<HTMLButtonElement>(".lexis-six-dots")) handle.disabled = !!query;
    if (!query) { for (const [section, open] of folds) setSettingsSectionOpen(section, open); folds.clear(); }
    for (const crumb of crumbs.values()) crumb.hidden = true;
    let count = 0;
    for (const [id, panel] of panels) {
      const label = panel.querySelector<HTMLElement>(".lexis-settings-search-group-label");
      label.hidden = !query;
      let matched = false;
      for (const section of sections.values()) {
        if (section.parentElement !== panel) continue;
        const found = !query || matchesSettingsSearch(`${label.textContent} ${section.textContent}`, query);
        section.hidden = !found;
        const crumb = crumbs.get(section);
        if (!found) { if (crumb) crumb.hidden = true; continue; }
        matched = true; count++;
        if (query) {
          for (const fold of [section as HTMLDetailsElement, ...section.querySelectorAll<HTMLDetailsElement>("details.lexis-settings-group")]) {
            if (!folds.has(fold)) folds.set(fold, fold.open);
            setSettingsSectionOpen(fold, true);
          }
          const crumb = crumbFor(section, label.textContent?.trim() || "");
          crumb.hidden = false;
        }
      }
      panel.hidden = query ? !matched : id !== activeTab(); panel.setAttribute("role", query ? "region" : "tabpanel");
    }
    empty.hidden = !query || count > 0;
    onRefresh?.();
  };
  const clearSearch = () => { input.value = ""; refresh(); input.focus(); };
  input.addEventListener("input", refresh);
  input.addEventListener("keydown", (event) => { if (event.key === "Escape" && input.value) { event.preventDefault(); clearSearch(); } });
  clear.addEventListener("click", clearSearch);
  refresh(); return { refresh };
}
