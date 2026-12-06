import { useEffect, useState } from 'react';
import { dailyFor, parseDaily, type DailyText } from '@oina/engine';
import raw from '../../../../content/daily.tsv?raw';
import { loadLexicon } from '../lib/lexicon';
import { Cyr } from './Cyr';
import { ReportButton } from './ReportButton';

const PROVERBS = parseDaily(raw);

/** «متن امروز» on the path: a short Tajik text to read, with the Persian one tap away. */
export function DailyCard() {
  const [text, setText] = useState<DailyText | null>(() => dailyFor(PROVERBS, [], new Date()));
  const [shown, setShown] = useState(false);
  useEffect(() => {
    loadLexicon().then((lex) => setText(dailyFor(PROVERBS, lex, new Date()))).catch(() => undefined);
  }, []);
  if (!text) return null;
  return (
    <div className="mb-8 rounded-3xl border-2 border-line bg-surface p-4">
      <p className="mb-2 text-sm text-muted">{text.kind === 'word' ? 'واژه‌ی تاجیکی امروز' : 'متن امروز'}</p>
      <Cyr className="block text-2xl leading-relaxed font-bold">{text.cyrillic}</Cyr>
      {shown ? (
        <div className="mt-3">
          <p className="text-lg">{text.persian}</p>
          {text.noteFa && <p className="mt-1 text-sm text-muted">در فارسی ایران: {text.noteFa}</p>}
          <div className="mt-2"><ReportButton refId={`daily:${text.cyrillic}`.slice(0, 120)} text={`${text.cyrillic} = ${text.persian}`} /></div>
        </div>
      ) : (
        <button type="button" onClick={() => setShown(true)} className="mt-3 font-semibold text-primary">نمایش فارسی</button>
      )}
    </div>
  );
}
