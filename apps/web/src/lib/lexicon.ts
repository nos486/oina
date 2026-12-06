/**
 * The big dictionary (content/lexicon/*.tsv). Loaded on demand as its own chunk, so it costs nothing
 * at app start; only the converter asks for it. Entries are unverified until a Tajik speaker confirms them.
 */
import { COMMON_WORDS, lexiconPairs, parseLexicon, type LexiconEntry } from '@oina/engine';

let cache: Promise<LexiconEntry[]> | null = null;

export function loadLexicon(): Promise<LexiconEntry[]> {
  cache ??= import('./lexicon-files').then(({ FILES }) =>
    Object.entries(FILES).flatMap(([path, text]) => parseLexicon(text, path.replace(/^.*\//, '').replace(/\.tsv$/, ''))),
  );
  return cache;
}

/** Pairs for the converter: they only fill gaps, so the hand-written common words keep priority. */
export async function loadLexiconPairs(): Promise<[string, string][]> {
  return lexiconPairs(await loadLexicon()).filter(([cyr]) => !(cyr in COMMON_WORDS));
}
