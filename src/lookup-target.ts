"use strict";

/** 主动查词时接受的文本长度上限；超过就当作"选中了一整段"，不查。 */
export const MAX_LOOKUP_LENGTH = 60;

/**
 * 规整选中文本：去掉不分隔空格、首尾空白，拒绝多行与纯符号。
 * 返回空串表示"这段文字不适合查词"。
 */
export function cleanLookupText(value: string): string {
  const text = String(value ?? "").replace(/\u00a0/g, " ").trim();
  if (!text) return "";
  if (text.length > MAX_LOOKUP_LENGTH) return "";
  if (/[\r\n]/.test(text)) return "";
  if (!/[\p{L}\p{N}]/u.test(text)) return "";
  return text;
}