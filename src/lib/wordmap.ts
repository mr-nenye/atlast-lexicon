import { WORDS, type WordEntry } from "../data/words";

/**
 * Build a stable mapping from dot index → WordEntry for the lifetime of
 * a page session. The pool is shuffled on every page load so the same
 * dot may show a different word after refresh (per brief), but stays
 * stable while the user explores.
 */
export function buildWordMap(dotCount: number): WordEntry[] {
  const pool = [...WORDS];
  // Fisher–Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const result: WordEntry[] = new Array(dotCount);
  for (let i = 0; i < dotCount; i++) {
    result[i] = pool[i % pool.length];
  }
  return result;
}
