/**
 * The big Cyrillic ↔ Persian dictionary. Source files are `content/lexicon/<topic>.tsv`, one entry per line:
 * `cyrillic<TAB>persian[<TAB>meaning in Iranian Persian, when it differs]`. Lines starting with # are comments.
 * Every entry is "unverified" (written by Claude) until a Tajik speaker confirms it.
 */
import type { ContentIssue } from './content-rules.js';

export interface LexiconEntry {
  cyr: string;
  fa: string;
  /** Iranian-Persian meaning, only when it differs from the spelling. */
  meaningFa?: string;
  topic: string;
}

export function parseLexicon(text: string, topic: string): LexiconEntry[] {
  const out: LexiconEntry[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [cyr = '', fa = '', meaning = ''] = line.split('\t').map((s) => s.trim());
    out.push({ cyr, fa, ...(meaning ? { meaningFa: meaning } : {}), topic });
  }
  return out;
}

const PERSIAN_OK = /^[ء-بت-غفقل-وًپچژکگی‌ ]+$/u;

/** Checks every entry; `tajikLetters` is every upper/lower letter of the alphabet. */
export function validateLexicon(entries: LexiconEntry[], tajikLetters: string): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const allowed = new Set([...tajikLetters, ' ', '-']);
  const seen = new Map<string, LexiconEntry>();
  for (const e of entries) {
    const where = `lexicon ${e.topic}: ${e.cyr}`;
    const bad = [...e.cyr].filter((c) => !allowed.has(c));
    if (!e.cyr || !e.fa) issues.push({ level: 'error', where, message: 'empty Cyrillic or Persian side' });
    else if (bad.length) issues.push({ level: 'error', where, message: `letters outside the Tajik alphabet: ${bad.join(' ')}` });
    if (e.fa && !PERSIAN_OK.test(e.fa)) issues.push({ level: 'error', where, message: `Persian side has unexpected characters: ${e.fa}` });
    if (e.fa && e.fa.split(/[\s‌]/).some((p) => !p)) issues.push({ level: 'error', where, message: 'stray space or half-space' });
    const key = e.cyr.toLowerCase();
    const prev = seen.get(key);
    if (prev && prev.fa !== e.fa) issues.push({ level: 'error', where, message: `also in ${prev.topic} as ${prev.fa}` });
    else if (!prev) seen.set(key, e);
  }
  return issues;
}

/** Entries merged by lower-case Cyrillic (first wins), ready for the converter. */
export function lexiconPairs(entries: LexiconEntry[]): [string, string][] {
  const m = new Map<string, string>();
  for (const e of entries) if (!m.has(e.cyr.toLowerCase())) m.set(e.cyr.toLowerCase(), e.fa);
  return [...m];
}
