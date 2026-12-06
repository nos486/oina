import { describe, expect, it } from 'vitest';
import { dailyFor, parseDaily, validateDaily } from '../src/daily.js';

const P = parseDaily('# c\nОб аз сар гузашт.\tآب از سر گذشت.\tproverb\nНон аз меҳнат аст.\tنان از محنت است.\tproverb\n');
const W = [{ cyr: 'калон', fa: 'کلان', meaningFa: 'بزرگ', topic: 't' }];

describe('daily text', () => {
  it('picks the same text all day and a different one the next day', () => {
    const a = dailyFor(P, W, new Date(2026, 0, 1, 8));
    expect(dailyFor(P, W, new Date(2026, 0, 1, 23))).toEqual(a);
    expect(dailyFor(P, W, new Date(2026, 0, 2, 8))).not.toEqual(a);
  });
  it('shows a Tajik word with its Iranian meaning every fourth day', () => {
    const kinds = new Set(Array.from({ length: 8 }, (_, i) => dailyFor(P, W, new Date(2026, 0, 1 + i))!.kind));
    expect(kinds).toEqual(new Set(['proverb', 'word']));
  });
  it('rejects unaligned word counts', () => {
    expect(validateDaily(parseDaily('Об аз сар\tآب از\tproverb'), 'ОбазсарабвгдеёжзийклмнопрстуфхцчшщъыьэюяАБ')).toHaveLength(1);
  });
});
