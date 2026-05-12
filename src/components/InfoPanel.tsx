import { useEffect, useRef, useState } from "react";
import type { WordEntry } from "../data/words";
import { validateSynonym } from "../lib/synonyms";

type Props = {
  entry: WordEntry | null;
  onClose: () => void;
};

type Status =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "ok" }
  | { kind: "invalid"; message: string };

export function InfoPanel({ entry, onClose }: Props) {
  const [synonyms, setSynonyms] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [justAdded, setJustAdded] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Synonyms + state reset whenever the user picks a new word.
  useEffect(() => {
    setSynonyms([]);
    setInput("");
    setStatus({ kind: "idle" });
    setJustAdded(false);
    abortRef.current?.abort();
  }, [entry?.word]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!entry) return;
    const candidate = input.trim();
    if (!candidate) return;

    // Disallow duplicates and the headword itself before hitting the API.
    if (candidate.toLowerCase() === entry.word.toLowerCase()) {
      setStatus({ kind: "invalid", message: "That's the same word." });
      return;
    }
    if (synonyms.some((s) => s.toLowerCase() === candidate.toLowerCase())) {
      setStatus({ kind: "invalid", message: "Already added." });
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus({ kind: "checking" });
    const result = await validateSynonym(entry.word, candidate, controller.signal);
    if (controller.signal.aborted) return;

    if (!result.checked) {
      setStatus({
        kind: "invalid",
        message: "Couldn't reach the dictionary. Check your connection.",
      });
      return;
    }
    if (!result.ok) {
      setStatus({
        kind: "invalid",
        message: `"${candidate}" isn't a recognised synonym of "${entry.word}".`,
      });
      return;
    }

    // Accept.
    setSynonyms((s) => [candidate, ...s]);
    setInput("");
    setStatus({ kind: "ok" });
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 600);
    window.setTimeout(
      () => setStatus((s) => (s.kind === "ok" ? { kind: "idle" } : s)),
      1200,
    );
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setInput(e.target.value);
    // Clear an error state as soon as the user edits the input.
    if (status.kind === "invalid") setStatus({ kind: "idle" });
  }

  if (!entry) return null;

  const isInvalid = status.kind === "invalid";
  const isChecking = status.kind === "checking";

  return (
    <aside
      className="fixed top-1/2 right-8 -translate-y-1/2 z-20 w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl border border-white/10 bg-[#0d0d14]/85 backdrop-blur-md p-6 shadow-[0_24px_64px_rgba(0,0,0,0.5)]"
      style={{ animation: "panel-in 0.25s cubic-bezier(0.2, 0.7, 0.2, 1)" }}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-3 right-3 size-7 grid place-items-center rounded-full text-white/40 hover:text-white hover:bg-white/5 transition-colors"
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
          <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>

      <h2 className="font-display text-3xl text-white tracking-tight leading-none mb-1">
        {entry.word}
      </h2>
      <div className="text-sky-300/80 italic text-sm mb-4">{entry.pos}</div>
      <p className="text-white/70 leading-relaxed text-[15px]">{entry.definition}</p>

      <form onSubmit={submit} className="mt-6">
        <label
          htmlFor="syn"
          className="block text-[11px] tracking-[0.12em] uppercase text-white/40 mb-2"
        >
          Add a synonym
        </label>
        <div
          className="flex gap-2"
          style={isInvalid ? { animation: "shake 0.4s cubic-bezier(0.36,0.07,0.19,0.97) both" } : undefined}
          key={isInvalid ? `err-${status.kind === "invalid" ? status.message : ""}` : "ok"}
        >
          <input
            id="syn"
            type="text"
            value={input}
            onChange={handleChange}
            disabled={isChecking}
            placeholder="e.g. transient"
            aria-invalid={isInvalid}
            aria-describedby={isInvalid ? "syn-error" : undefined}
            className={`flex-1 rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/30 transition-colors focus:outline-none disabled:opacity-50 ${
              isInvalid
                ? "bg-rose-500/10 border border-rose-400/60 focus:border-rose-400"
                : "bg-white/[0.04] border border-white/10 focus:border-sky-300/60 focus:bg-white/[0.06]"
            }`}
          />
          <button
            type="submit"
            disabled={!input.trim() || isChecking}
            className="bg-sky-300 text-[#0a0a0f] font-medium text-sm rounded-lg px-4 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-sky-200 transition-colors min-w-[60px]"
          >
            {isChecking ? (
              <span className="inline-block size-3 rounded-full border-2 border-[#0a0a0f]/30 border-t-[#0a0a0f] animate-spin align-middle" />
            ) : (
              "Add"
            )}
          </button>
        </div>
        {isInvalid && (
          <p
            id="syn-error"
            role="alert"
            className="mt-2 text-[12px] text-rose-300 leading-snug"
            style={{ animation: "msg-in 0.2s ease both" }}
          >
            {status.message}
          </p>
        )}
        {status.kind === "ok" && (
          <p className="mt-2 text-[12px] text-emerald-300/90 leading-snug">
            Nice — added.
          </p>
        )}
      </form>

      {synonyms.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {synonyms.map((s, i) => (
            <span
              key={`${s}-${i}`}
              className={`inline-flex items-center text-[13px] rounded-full px-3 py-1 bg-white/[0.06] text-white/85 border border-white/10 ${
                i === 0 && justAdded ? "ring-2 ring-sky-300/50" : ""
              }`}
              style={i === 0 && justAdded ? { animation: "chip-pop 0.4s ease both" } : undefined}
            >
              {s}
            </span>
          ))}
        </div>
      )}
    </aside>
  );
}
