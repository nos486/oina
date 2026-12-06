/** «متن امروز»: one proverb a day, and every fourth day a Tajik word whose meaning differs from Iranian Persian. */
import type { ContentIssue } from './content-rules.js';
import type { LexiconEntry } from './lexicon.js';
import { splitWords } from './translit.js';

export interface DailyText {
  cyrillic: string;
  persian: string;
  kind: 'proverb' | 'word';
  /** For words: the Iranian-Persian meaning. */
  noteFa?: string;
}

export function parseDaily(text: string): DailyText[] {
  const out: DailyText[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [cyrillic = '', persian = '', kind = 'proverb'] = line.split('\t').map((s) => s.trim());
    out.push({ cyrillic, persian, kind: kind === 'word' ? 'word' : 'proverb' });
  }
  return out;
}

export function validateDaily(entries: DailyText[], tajikLetters: string): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const allowed = new Set([...tajikLetters, ' ', '-', ',', '.', '!', '?', '«', '»', ':', ';']);
  for (const e of entries) {
    const where = `daily: ${e.cyrillic}`;
    const bad = [...e.cyrillic].filter((c) => !allowed.has(c));
    if (bad.length) issues.push({ level: 'error', where, message: `letters outside the Tajik alphabet: ${bad.join(' ')}` });
    if (/[كيى]/u.test(e.persian)) issues.push({ level: 'error', where, message: 'Arabic kaf/ye in the Persian text' });
    const a = splitWords(e.cyrillic).length;
    const b = splitWords(e.persian).length;
    if (a !== b) issues.push({ level: 'error', where, message: `${a} Cyrillic words but ${b} Persian words` });
  }
  return issues;
}

const DAY_MS = 86_400_000;

/** The text for a calendar day (local date parts, so everyone changes at midnight). */
export function dailyFor(proverbs: DailyText[], words: LexiconEntry[], now: Date): DailyText | null {
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY_MS);
  const withMeaning = words.filter((w) => w.meaningFa);
  if (withMeaning.length && day % 4 === 3) {
    const w = withMeaning[Math.floor(day / 4) % withMeaning.length]!;
    return { cyrillic: w.cyr, persian: w.fa, kind: 'word', noteFa: w.meaningFa };
  }
  const list = proverbs.filter((p) => p.kind === 'proverb');
  return list.length ? list[day % list.length]! : null;
}
