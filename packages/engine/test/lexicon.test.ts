import { describe, expect, it } from 'vitest';
import { lexiconPairs, parseLexicon, validateLexicon } from '../src/lexicon.js';

const LETTERS = 'АБВГҒДЕЁЖЗИӢЙКҚЛМНОПРСТУӮФХҲЧҶШЪЭЮЯабвгғдеёжзиӣйкқлмнопрстуӯфхҳчҷшъэюя';

describe('lexicon', () => {
  it('parses lines, comments and the optional meaning column', () => {
    const e = parseLexicon('# c\nкалон\tکلان\tبزرگ\n\nнон\tنان\n', 'x');
    expect(e).toEqual([
      { cyr: 'калон', fa: 'کلان', meaningFa: 'بزرگ', topic: 'x' },
      { cyr: 'нон', fa: 'نان', topic: 'x' },
    ]);
  });

  it('flags Latin lookalikes, Arabic letters and conflicting spellings', () => {
    const bad = parseLexicon('mоҳ\tماه\nнон\tنان\nнон\tنون\nкитоб\tكتاب\n', 't'); // Latin m; Arabic kaf
    const msgs = validateLexicon(bad, LETTERS).map((i) => i.message).join('|');
    expect(msgs).toContain('outside the Tajik alphabet');
    expect(msgs).toContain('also in t as');
    expect(msgs).toContain('unexpected characters');
  });

  it('merges by lower-case Cyrillic, first entry wins', () => {
    expect(lexiconPairs(parseLexicon('Нон\tنان\nнон\tنان\n', 't'))).toEqual([['нон', 'نان']]);
  });
});
