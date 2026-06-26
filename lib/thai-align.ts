import { WordTimestamp } from "./types";

/**
 * Refine Whisper's word/token timestamps into proper word boundaries.
 *
 * Whisper segments Thai by its own BPE tokenizer, which doesn't know real Thai
 * word boundaries (Thai has no spaces). This re-segments the transcript with the
 * platform's ICU dictionary (Intl.Segmenter, locale "th") — comparable to
 * PyThaiNLP newmm but built into Node, zero dependencies — and maps each word
 * back onto Whisper's per-character timing.
 *
 * Tokens are concatenated, then split into maximal same-script runs (Thai vs
 * non-Thai) BEFORE segmenting, so a Thai word can never merge with an adjacent
 * Latin word/number — mixed Thai/English captions stay correct. Timing is still
 * bounded by Whisper's token resolution (interpolated per character within a
 * token), but the WORDS now match real word boundaries.
 */
export function refineThaiWords(words: WordTimestamp[]): WordTimestamp[] {
  if (!words || words.length === 0) return words;

  // 1) Concatenate tokens; record each character's [start, end] time
  //    (interpolated across its source token) and which token it came from.
  let text = "";
  const charStart: number[] = [];
  const charEnd: number[] = [];
  const charTok: number[] = [];
  words.forEach((t, tok) => {
    const w = (t.word ?? "").replace(/\s+/g, "");
    if (!w) return;
    const span = Math.max(0, t.end - t.start);
    for (let i = 0; i < w.length; i++) {
      text += w[i];
      charStart.push(t.start + (span * i) / w.length);
      charEnd.push(t.start + (span * (i + 1)) / w.length);
      charTok.push(tok);
    }
  });
  if (text.length === 0) return words;

  const isThai = (ch: string) => /[฀-๿]/.test(ch);
  const segmenter = new Intl.Segmenter("th", { granularity: "word" });
  const out: WordTimestamp[] = [];

  const emit = (from: number, to: number) => {
    const w = text.slice(from, to);
    if (w.trim().length === 0) return;
    out.push({
      word: w,
      start: +(charStart[from] ?? 0).toFixed(3),
      end: +(charEnd[to - 1] ?? 0).toFixed(3),
    });
  };

  // Thai run → re-segment on real word boundaries (ICU dictionary).
  const flushThai = (from: number, to: number) => {
    const slice = text.slice(from, to);
    for (const part of Array.from(segmenter.segment(slice))) {
      emit(from + part.index, from + part.index + part.segment.length);
    }
  };

  // Non-Thai run (Latin / digits) → Whisper already tokenizes these well, so keep
  // its original boundaries instead of re-merging (e.g. "Omega" + "3" stay apart).
  const flushOther = (from: number, to: number) => {
    let s = from;
    for (let i = from + 1; i <= to; i++) {
      if (i === to || charTok[i] !== charTok[i - 1]) {
        emit(s, i);
        s = i;
      }
    }
  };

  // 2) Walk the string, flushing each maximal Thai / non-Thai run.
  let runStart = 0;
  for (let i = 1; i <= text.length; i++) {
    if (i === text.length || isThai(text[i]) !== isThai(text[i - 1])) {
      (isThai(text[runStart]) ? flushThai : flushOther)(runStart, i);
      runStart = i;
    }
  }

  return out.length > 0 ? out : words;
}
