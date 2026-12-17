/**
 * Normalizes product names strictly by trimming, collapsing extra spaces, and lowercasing
 * Latin characters. Never merges distinct products that merely look similar.
 */
export function normalizeProductName(rawName) {
  return String(rawName || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function cleanDisplayText(rawText) {
  return String(rawText || "").trim().replace(/\s+/g, " ");
}
