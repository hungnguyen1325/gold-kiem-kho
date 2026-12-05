/** One character folded for matching: lower-case, no Vietnamese diacritics (đ → d). */
function foldChar(c: string) {
  return c
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();
}

/** Lower-case, strip Vietnamese diacritics and spaces: "Thu chi" ≈ "thuchi" ≈ "THU CHI". */
export function foldText(text: string) {
  return Array.from(text.normalize("NFC"), foldChar).join("").replace(/\s+/g, "");
}

/** True when every word of `query` appears in one of `fields` (accent- and case-insensitive). */
export function matchesQuery(query: string, ...fields: string[]) {
  const words = query.trim().split(/\s+/).filter(Boolean).map(foldText);
  if (words.length === 0) return true;
  const haystack = fields.map(foldText).join("|");
  return words.every((w) => haystack.includes(w));
}

export interface FuzzyMatch {
  /** Higher is better. */
  score: number;
  /** Indices (in `Array.from(label)`) of the matched characters, for highlighting. */
  hits: number[];
}

/**
 * VS Code–style fuzzy match of `query` against `label`, ignoring accents, case and spaces:
 * - contiguous match ("thu chi", "nhap") ranks highest, more so at the start / a word start;
 * - otherwise the query letters in order ("tkkt" → "Tài khoản kế toán"), favouring word starts.
 * Returns null when the label does not match.
 */
export function fuzzyMatch(query: string, label: string): FuzzyMatch | null {
  const q = foldText(query);
  if (!q) return { score: 0, hits: [] };

  const chars = Array.from(label.normalize("NFC"));
  // The label without spaces, plus where each of its letters sits in `chars`.
  let flat = "";
  const at: number[] = [];
  chars.forEach((c, i) => {
    const f = foldChar(c);
    if (f.trim()) {
      flat += f[0];
      at.push(i);
    }
  });
  const isWordStart = (i: number) => i === 0 || !chars[i - 1].trim();

  const start = flat.indexOf(q);
  if (start >= 0) {
    const hits = at.slice(start, start + q.length);
    // Running across a word boundary the user did not type ("nk" in "Tồn kho") is weaker than initials ("Nhật ký").
    const crossings = /\s/.test(query.trim()) ? 0 : hits.slice(1).filter(isWordStart).length;
    return { score: 100 + (start === 0 ? 50 : 0) + (isWordStart(hits[0]) ? 20 : 0) - start - crossings * 60, hits };
  }

  // Letters in order, each one either right after the previous match or at a word start
  // ("tkkt" → Tài khoản kế toán, "nhh" → Nhập hàng) — not scattered mid-word ("nhap" ≠ "Nhà cung cấp").
  const find = (j: number, from: number, prev: number): number[] | null => {
    if (j === q.length) return [];
    for (let k = from; k < flat.length; k++) {
      if (flat[k] !== q[j] || !(k === prev + 1 || isWordStart(at[k]))) continue;
      const rest = find(j + 1, k + 1, k);
      if (rest) return [at[k], ...rest];
    }
    return null;
  };
  const hits = find(0, 0, -2);
  if (!hits) return null;
  const wordStarts = hits.filter(isWordStart).length;
  return { score: 40 + wordStarts * 5 - (hits[hits.length - 1] - hits[0]) * 0.5, hits };
}

/** Match on the label (highlighted), falling back to the description (ranked last, no highlight). */
export function rankItem(query: string, label: string, desc: string): FuzzyMatch | null {
  return fuzzyMatch(query, label) ?? (matchesQuery(query, desc) ? { score: 10, hits: [] } : null);
}
