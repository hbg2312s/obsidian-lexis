"use strict";

/** frontmatter 里的忽略标记：支持布尔、1 和常见字符串写法。 */
export function isIgnoredValue(value: unknown): boolean {
  if (value === true || value === 1) return true;
  if (typeof value === "string") return /^(?:true|yes|1)$/i.test(value.trim());
  return false;
}