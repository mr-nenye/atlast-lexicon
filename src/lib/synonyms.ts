/**
 * Check whether `candidate` is a recognised synonym of `word`.
 *
 * Uses the Datamuse `rel_syn` endpoint, which is sourced from WordNet
 * (i.e. dictionary-grade). No API key needed. Failures are treated as
 * "could not verify" — callers should decide how to handle that.
 */
export async function validateSynonym(
  word: string,
  candidate: string,
  signal?: AbortSignal,
): Promise<{ ok: boolean; checked: boolean }> {
  const normWord = word.trim().toLowerCase();
  const normCand = candidate.trim().toLowerCase();

  if (!normCand) return { ok: false, checked: true };
  if (normCand === normWord) return { ok: false, checked: true };

  try {
    const url = `https://api.datamuse.com/words?rel_syn=${encodeURIComponent(normWord)}&max=200`;
    const res = await fetch(url, { signal });
    if (!res.ok) return { ok: false, checked: false };
    const data = (await res.json()) as Array<{ word: string }>;
    const set = new Set(data.map((d) => d.word.toLowerCase()));
    return { ok: set.has(normCand), checked: true };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, checked: false };
    }
    return { ok: false, checked: false };
  }
}
