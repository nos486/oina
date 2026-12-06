/** pnpm content:validate — fails (exit 1) when content breaks the rules in the design doc. */
import type { Reading, Story } from '@oina/shared';
import fs from 'node:fs';
import path from 'node:path';
import { bareWord, parseDaily, parseLexicon, splitWords, validateContent, validateDaily, validateLexicon } from '@oina/engine';
import { CONTENT_DIR, loadBundle, readJson } from './lib/load-content.js';

const bundle = loadBundle();
const issues = validateContent(bundle);
// Reading room: word-by-word reveal needs the same word count in both scripts.
for (const r of readJson<Reading[]>('readings.json')) {
  r.lines.forEach((l, i) => {
    const a = splitWords(l.cyrillic).length;
    const b = splitWords(l.persian).length;
    if (a !== b) issues.push({ level: 'error', where: `reading ${r.id} line ${i + 1}`, message: `${a} Cyrillic words but ${b} Persian words` });
  });
}
// Stories: the same word-count rule per sentence, unique ids, glossary keys that occur in the text.
const storyIds = new Set<string>();
for (const s of readJson<Story[]>('stories.json')) {
  if (storyIds.has(s.id)) issues.push({ level: 'error', where: `story ${s.id}`, message: 'duplicate id' });
  storyIds.add(s.id);
  const keys = new Set<string>();
  s.paragraphs.forEach((p, pi) =>
    p.forEach((l, li) => {
      const a = splitWords(l.cyrillic);
      const b = splitWords(l.persian).length;
      a.forEach((w) => keys.add(bareWord(w).toLowerCase()));
      if (a.length !== b) issues.push({ level: 'error', where: `story ${s.id} ¶${pi + 1} line ${li + 1}`, message: `${a.length} Cyrillic words but ${b} Persian words` });
    }),
  );
  for (const k of Object.keys(s.glossary)) {
    if (!keys.has(k)) issues.push({ level: 'error', where: `story ${s.id}`, message: `glossary word "${k}" is not in the text` });
  }
}
// Lexicon: every .tsv under content/lexicon uses only Tajik letters and clean Persian spelling.
const lexDir = path.join(CONTENT_DIR, 'lexicon');
const lexicon = fs.existsSync(lexDir)
  ? fs.readdirSync(lexDir).filter((f) => f.endsWith('.tsv')).sort().flatMap((f) => parseLexicon(fs.readFileSync(path.join(lexDir, f), 'utf8'), f.replace(/\.tsv$/, '')))
  : [];
issues.push(...validateLexicon(lexicon, bundle.letters.flatMap((l) => [l.upper, l.lower]).join('')));
const dailyFile = path.join(CONTENT_DIR, 'daily.tsv');
if (fs.existsSync(dailyFile)) issues.push(...validateDaily(parseDaily(fs.readFileSync(dailyFile, 'utf8')), bundle.letters.flatMap((l) => [l.upper, l.lower]).join('')));
// A taught word must not be spelled differently in the lexicon.
const lexByCyr = new Map(lexicon.map((e) => [e.cyr.toLowerCase(), e.fa]));
for (const w of bundle.words) {
  const fa = lexByCyr.get(w.cyrillic.toLowerCase());
  if (fa && fa !== w.persian) issues.push({ level: 'warning', where: `lexicon vs word ${w.id}`, message: `${w.cyrillic}: lexicon ${fa}, lesson ${w.persian}` });
}
const errors = issues.filter((i) => i.level === 'error');
const warnings = issues.filter((i) => i.level === 'warning');
const verbose = process.argv.includes('--verbose');

for (const i of errors) console.error(`✗ ${i.where}: ${i.message}`);
if (verbose) for (const i of warnings) console.warn(`! ${i.where}: ${i.message}`);
else if (warnings.length) console.warn(`! ${warnings.length} warning(s); run with --verbose to list them`);

console.log(
  `${bundle.letters.length} letters, ${bundle.words.length} words, ${bundle.lessons.length} lessons, ${bundle.stages.length} stages`,
);
if (errors.length) {
  console.error(`\n${errors.length} error(s).`);
  process.exit(1);
}
console.log('Content OK');
