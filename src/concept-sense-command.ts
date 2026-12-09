"use strict";

import { Modal, Notice, TFile, normalizePath, type App, type Command } from "obsidian";
import { appendSenseToBlock } from "./concept-senses";

type Translate = (key: string, vars?: Record<string, string | number | boolean>) => string;

export interface ConceptSenseCommandHost {
  app: App;
  t: Translate;
}

/** 去掉文件名里非法字符，压成一行短名。 */
function sanitizeLabel(value: string): string {
  return value
    .replace(/[\\/:*?"<>|\n\r\t]/g, " ")
    .replace(/\[/g, " ")
    .replace(/\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** 为概念新建一篇义项笔记，并自动登记进它的 senses 块。 */
export async function createConceptSense(app: App, t: Translate, concept: TFile, rawLabel: string): Promise<void> {
  const label = sanitizeLabel(rawLabel);
  if (!label) { new Notice(t("senses.needLabel")); return; }
  const title = `${concept.basename}·${label}`;
  const folder = concept.parent && concept.parent.path && concept.parent.path !== "/" ? `${concept.parent.path}/` : "";
  const targetPath = normalizePath(`${folder}${title}.md`);
  if (app.vault.getAbstractFileByPath(targetPath)) { new Notice(t("senses.exists", { title })); return; }
  const skeleton = `## ${label}\n\n（在这里写「${concept.basename}」在「${label}」语境下的解读。）\n\n#### 出处\n\n- \n`;
  let created: TFile | null = null;
  try {
    created = await app.vault.create(targetPath, skeleton);
  } catch (error) {
    new Notice(t("senses.createFailed", { error: error instanceof Error ? error.message : typeof error === "string" ? error : "unknown error" }));
    return;
  }
  try {
    const raw = await app.vault.read(concept);
    const next = appendSenseToBlock(raw, title, label);
    if (next !== raw) await app.vault.modify(concept, next);
  } catch { /* 笔记已建好；登记失败可手动补 senses 块 */ }
  new Notice(t("senses.created", { title }));
  void app.workspace.openLinkText(created.basename, concept.path, true);
}

class ConceptSenseModal extends Modal {
  constructor(private host: ConceptSenseCommandHost, private concept: TFile) { super(host.app); }
  onOpen(): void {
    const t = (key: string, vars?: Record<string, string | number | boolean>) => this.host.t(key, vars);
    this.setTitle(t("senses.newTitle", { concept: this.concept.basename }));
    const form = this.contentEl.createEl("form", { cls: "lexis-concept-sense-form" });
    form.createEl("label", { text: t("senses.newLabel"), cls: "lexis-manual-term-field" });
    const input = form.createEl("input", { type: "text", attr: { placeholder: t("senses.newPlaceholder") } });
    input.focus();
    const submit = form.createEl("button", { text: t("senses.newSubmit"), cls: "mod-cta" });
    submit.type = "submit";
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const value = input.value;
      this.close();
      void createConceptSense(this.host.app, this.host.t, this.concept, value);
    });
  }
  onClose(): void { this.contentEl.empty(); }
}

/** 「为当前概念新建义项…」命令：在命令面板/快捷键里对当前 Markdown 笔记可用。 */
export function newConceptSenseCommand(host: ConceptSenseCommandHost): Command {
  return {
    id: "new-concept-sense",
    name: host.t("command.newSense"),
    checkCallback: (checking) => {
      const file = host.app.workspace.getActiveFile();
      const ok = file instanceof TFile && file.extension === "md";
      if (ok && !checking) new ConceptSenseModal(host, file).open();
      return ok;
    },
  };
}
