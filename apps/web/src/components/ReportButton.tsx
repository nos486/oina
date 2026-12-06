import { useState } from 'react';
import { auth } from '../lib/auth';

/** «این غلط است»: sends a short report about one item to the admin page. Works without an account. */
export function ReportButton({ refId, text }: { refId: string; text: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const send = async () => {
    setState('sending');
    try {
      await auth.report({ ref: refId.slice(0, 120), text: text.slice(0, 300) });
      setState('sent');
    } catch {
      setState('failed');
    }
  };
  if (state === 'sent') return <p className="text-sm text-muted">ممنون! گزارشت ثبت شد.</p>;
  return (
    <button type="button" onClick={send} disabled={state === 'sending'} className="text-sm text-muted underline decoration-dotted">
      {state === 'failed' ? 'ارسال نشد؛ دوباره امتحان کن' : 'این غلط است؟'}
    </button>
  );
}
