import type { LexisSettings, SelectionPillAction } from "./types";
import type { ColorComponent } from "obsidian";
import { SELECTION_PILL_ACTIONS, normalizePillActions } from "./selection-pill-order";
import { normalizePillScale, positionSelectionPill, type PillOffset } from "./selection-pill-position";

interface Dependencies {
  Setting: typeof import("obsidian").Setting;
  settings: LexisSettings;
  t: (key: string) => string;
  save: () => Promise<void>;
}

export function addSelectionPillPosition(container: HTMLElement, { Setting, settings, t, save }: Dependencies): void {
  let offset: PillOffset = { x: settings.selectionPillOffsetX ?? 0, y: settings.selectionPillOffsetY ?? 0 };
  let scale = normalizePillScale(settings.selectionPillScale);
  new Setting(container).setName(t("settings.pillPosition")).setDesc(t("settings.pillPositionDesc"))
    .addExtraButton(button => button.setIcon("reset").setTooltip(t("settings.pillReset")).onClick(() => {
      offset = { x: 0, y: 0 };
      scale = 1;
      render();
      void persist();
    }));

  const preview = container.createDiv({ cls: "lexis-pill-position-preview" });
  const selection = preview.createSpan({ cls: "lexis-pill-position-selection", text: t("settings.pillPreviewText") });
  const handle = preview.createEl("button", { cls: "lexis-pill-position-handle", text: t("settings.pillDrag") });
  handle.type = "button";
  handle.setAttribute("aria-label", t("settings.pillDragLabel"));
  handle.title = t("settings.pillDragLabel");
  const controls = container.createDiv({ cls: "lexis-pill-position-inputs" });
  const inputs = {} as Record<keyof PillOffset, HTMLInputElement>;
  for (const axis of ["x", "y"] as const) {
    const label = controls.createEl("label");
    label.createSpan({ text: t(axis === "x" ? "settings.pillOffsetX" : "settings.pillOffsetY") });
    const input = label.createEl("input", { type: "number" });
    input.step = "1";
    inputs[axis] = input;
    input.addEventListener("change", () => {
      if (Number.isFinite(input.valueAsNumber)) {
        offset[axis] = Math.round(input.valueAsNumber);
        void persist();
      }
      render();
    });
  }
  const scaleRow = controls.createEl("label", { cls: "lexis-pill-scale-control" });
  scaleRow.createSpan({ text: t("settings.pillSize") });
  const scaleInput = scaleRow.createEl("input", { type: "range" });
  scaleInput.min = "75"; scaleInput.max = "150"; scaleInput.step = "5";
  scaleInput.setAttribute("aria-label", t("settings.pillSize"));
  const scaleValue = scaleRow.createEl("output");
  scaleInput.addEventListener("input", () => {
    scale = normalizePillScale(scaleInput.valueAsNumber / 100);
    render();
  });
  scaleInput.addEventListener("change", () => { void persist(); });
  function render() {
    preview.style.setProperty("--lexis-pill-scale", String(scale));
    preview.style.setProperty("--lexis-pill-x", `${offset.x}px`);
    preview.style.setProperty("--lexis-pill-y", `${offset.y}px`);
    inputs.x.value = String(offset.x);
    inputs.y.value = String(offset.y);
    scaleInput.value = String(Math.round(scale * 100));
    scaleValue.textContent = `${Math.round(scale * 100)}%`;
  }
  async function persist() {
    settings.selectionPillOffsetX = offset.x;
    settings.selectionPillOffsetY = offset.y;
    settings.selectionPillScale = scale;
    await save();
  }

  let drag: { id: number; x: number; y: number; left: number; top: number; initial: PillOffset } | null = null;
  handle.addEventListener("pointerdown", event => {
    if (event.button !== 0 || drag) return;
    event.preventDefault();
    handle.focus({ preventScroll: true });
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: handle.offsetLeft, top: handle.offsetTop, initial: { ...offset } };
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener("pointermove", event => {
    if (!drag || drag.id !== event.pointerId) return;
    const anchor = { left: selection.offsetLeft, bottom: selection.offsetTop + selection.offsetHeight };
    const position = positionSelectionPill(anchor,
      { width: handle.offsetWidth, height: handle.offsetHeight },
      { width: preview.clientWidth, height: preview.clientHeight },
      { x: drag.left + event.clientX - drag.x - anchor.left, y: drag.top + event.clientY - drag.y - anchor.bottom - 6 });
    offset = { x: Math.round(position.left - anchor.left), y: Math.round(position.top - anchor.bottom - 6) };
    render();
  });
  handle.addEventListener("pointerup", event => {
    if (!drag || drag.id !== event.pointerId) return;
    drag = null;
    handle.releasePointerCapture(event.pointerId);
    void persist();
  });
  const cancelDrag = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return;
    offset = drag.initial;
    drag = null;
    render();
  };
  handle.addEventListener("pointercancel", cancelDrag);
  handle.addEventListener("lostpointercapture", cancelDrag);
  handle.addEventListener("keydown", event => {
    if (drag) return;
    const directions: Record<string, PillOffset> = {
      ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
      ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
    };
    const delta = directions[event.key];
    if (!delta) return;
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    offset = { x: offset.x + delta.x * step, y: offset.y + delta.y * step };
    render();
    void persist();
  });
  render();
}

/** 药丸外观：图标/文字、分隔线、颜色与不透明度。 */
export function addSelectionPillStyle(container: HTMLElement, { Setting, settings, t, save }: Dependencies): void {
  const doc = container.ownerDocument;
  const accent = (() => {
    try { return doc.defaultView?.getComputedStyle(doc.body).getPropertyValue("--interactive-accent").trim() || "#7c5cff"; }
    catch { return "#7c5cff"; }
  })();
  let picker: ColorComponent | null = null;
  new Setting(container).setName(t("settings.pillIconOnly")).setDesc(t("settings.pillIconOnlyDesc"))
    .addToggle((toggle) => toggle.setValue(settings.selectionPillIconOnly !== false)
      .onChange(async (value) => { settings.selectionPillIconOnly = value; await save(); }));
  new Setting(container).setName(t("settings.pillDividers")).setDesc(t("settings.pillDividersDesc"))
    .addToggle((toggle) => toggle.setValue(settings.selectionPillDividers !== false)
      .onChange(async (value) => { settings.selectionPillDividers = value; await save(); }));
  new Setting(container).setName(t("settings.pillColor")).setDesc(t("settings.pillColorDesc"))
    .addColorPicker((cp) => { picker = cp; cp.setValue(settings.selectionPillColor || accent).onChange(async (value) => { settings.selectionPillColor = value; await save(); }); })
    .addExtraButton((button) => button.setIcon("reset").setTooltip(t("settings.pillColorReset")).onClick(async () => { settings.selectionPillColor = ""; picker?.setValue(accent); await save(); }));
  new Setting(container).setName(t("settings.pillOpacity")).setDesc(t("settings.pillOpacityDesc"))
    .addSlider((slider) => slider.setLimits(40, 100, 5).setValue(Math.round((Number(settings.selectionPillOpacity) || 1) * 100))
      .onChange(async (value) => { settings.selectionPillOpacity = value / 100; await save(); }));
}

/** 药丸按钮：勾选决定显示哪些，上下箭头决定顺序。 */
export function addSelectionPillActions(container: HTMLElement, { Setting, settings, t, save }: Dependencies): void {
  const list = container.createDiv({ cls: "lexis-pill-actions" });
  const current = () => normalizePillActions(settings.selectionPillActions, settings.selectionPillOrder);
  const move = async (action: SelectionPillAction, delta: number) => {
    const actions = current();
    const index = actions.indexOf(action);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= actions.length) return;
    actions.splice(index, 1);
    actions.splice(target, 0, action);
    settings.selectionPillActions = actions;
    await save();
    render();
  };
  const render = () => {
    list.empty();
    const actions = current();
    const enabled = new Set(actions);
    for (const action of SELECTION_PILL_ACTIONS) {
      const row = new Setting(list).setName(t(`settings.pillAction.${action}`));
      const description = t(`settings.pillAction.${action}Desc`);
      if (description !== `settings.pillAction.${action}Desc`) row.setDesc(description);
      row.addToggle((toggle) => toggle.setValue(enabled.has(action)).onChange(async (value) => {
        const next = value ? [...current(), action] : current().filter((item) => item !== action);
        settings.selectionPillActions = normalizePillActions(next, settings.selectionPillOrder);
        await save();
        render();
      }));
      if (!enabled.has(action)) continue;
      const index = actions.indexOf(action);
      row.addExtraButton((button) => button
        .setIcon("arrow-up")
        .setTooltip(t("settings.pillActionUp"))
        .setDisabled(index === 0)
        .onClick(() => { void move(action, -1); }));
      row.addExtraButton((button) => button
        .setIcon("arrow-down")
        .setTooltip(t("settings.pillActionDown"))
        .setDisabled(index === actions.length - 1)
        .onClick(() => { void move(action, 1); }));
    }
    list.createDiv({ cls: "lexis-dim", text: actions.length ? t("settings.pillActionsHint") : t("settings.pillActionsEmpty") });
  };
  render();
}
