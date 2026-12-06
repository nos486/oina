import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Ctx, Grade, Question, Response, SessionMode, SessionState } from '@oina/engine';
import { answer, applyAnswer, isTestMode, currentQuestion, gainHeart, loseHeart, nextHeartIn, sessionProgress, startSession } from '@oina/engine';
import { Button, ProgressBar } from '../components/ui';
import { Hoopoe } from '../components/Hoopoe';
import { Cyr } from '../components/Cyr';
import { ReportButton } from '../components/ReportButton';
import { fxCorrect, fxWrong } from '../lib/fx';
import { n } from '../lib/format';
import { progressStore, useProgress } from '../state/progress';
import { ChoiceExercise } from './ChoiceExercise';
import { BuildWordExercise } from './BuildWordExercise';
import { MatchExercise } from './MatchExercise';

interface Props {
  mode: SessionMode;
  questions: Question[];
  level: 1 | 2 | 3;
  ctx: Ctx;
  onComplete: (s: SessionState) => void;
  /** Resume a saved session instead of starting fresh. */
  initialState?: SessionState;
  /** Called after every answer with the new state (used to save the lesson for later). */
  onProgress?: (s: SessionState) => void;
}

/** A one-line description of what the learner saw, for the report. */
function describeQuestion(q: Question, correctAnswer: string): string {
  const prompt = q.type === 'match' ? q.pairs.map((p) => `${p.cyr}=${p.fa}`).join(' ') : q.prompt.text;
  return `${q.type}: ${prompt} → ${correctAnswer}`;
}

const PRAISE = ['درست است!', 'آفرین!', 'عالی!', 'دقیقاً!', 'ایول!', 'همین است!'];

/** Runs any session (lesson, review, mistakes, stage test): question → check → feedback → next. */
export function SessionRunner({ mode, questions, level, ctx, onComplete, initialState, onProgress }: Props) {
  const navigate = useNavigate();
  const progress = useProgress();
  const [state, setState] = useState(() => initialState ?? startSession(mode, questions, level));
  const [response, setResponse] = useState<Response | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ grade: Grade; combo: boolean; q: Question; xp: number; praise: string } | null>(null);
  const shownAt = useRef(Date.now());
  // While feedback shows, keep the answered question on screen (the session may already be done).
  const q = feedback ? feedback.q : currentQuestion(state);
  const outOfHearts = mode === 'lesson' && progress.settings.hearts && progress.hearts.count <= 0 && !feedback;

  useEffect(() => {
    shownAt.current = Date.now();
  }, [q?.id]);

  const submit = useCallback(
    (r: Response) => {
      if (!q || feedback) return;
      const now = new Date();
      const elapsedMs = Date.now() - shownAt.current;
      // Refresh retry context with the latest progress so confusions feed new distractors.
      const out = answer(state, r, { ...ctx, progress: progressStore.get() });
      progressStore.update((p) => {
        let next = p;
        for (const it of out.grade.items) next = applyAnswer(next, { itemKey: it.itemKey, correct: it.correct, elapsedMs, chosen: it.chosen }, now);
        if (!out.grade.correct && mode === 'lesson') next = loseHeart(next, now);
        if (out.grade.correct && mode !== 'lesson' && !isTestMode(mode)) next = gainHeart(next);
        return next;
      });
      if (out.grade.correct) fxCorrect();
      else fxWrong();
      setState(out.state);
      onProgress?.(out.state);
      setFeedback({ grade: out.grade, combo: out.comboActive, q, xp: out.xp, praise: PRAISE[Math.floor(Math.random() * PRAISE.length)]! });
    },
    [q, feedback, state, ctx, mode, onProgress],
  );

  const next = useCallback(() => {
    setFeedback(null);
    setResponse(null);
    setSelected(null);
    if (state.done) onComplete(state);
  }, [state, onComplete]);

  // Enter = check / continue.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (feedback) next();
      else if (response && q?.type === 'buildWord') submit(response);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [feedback, response, next, submit]);

  // A tap on a choice checks it right away (no separate «بررسی» tap).
  const onChoice = useCallback(
    (r: Response | null, id: string | null) => {
      setResponse(r);
      setSelected(id);
      if (r) submit(r);
    },
    [submit],
  );

  // A correct answer moves on by itself after a moment; the «ادامه» button still works sooner.
  useEffect(() => {
    if (!feedback?.grade.correct) return;
    const t = window.setTimeout(next, 1100);
    return () => window.clearTimeout(t);
  }, [feedback, next]);

  if (outOfHearts) {
    const minutes = Math.ceil((nextHeartIn(progress, new Date()) ?? 0) / 60000);
    return (
      <div className="mx-auto flex min-h-dvh max-w-[720px] flex-col items-center justify-center gap-4 p-6 text-center">
        <Hoopoe size={96} mood="sad" />
        <h2 className="text-2xl font-extrabold">جانت تمام شد</h2>
        <p className="text-muted">
          جان بعدی تا {n(minutes)} دقیقه‌ی دیگر پر می‌شود. با مرور هم جان می‌گیری؛ مرور هیچ‌وقت جان کم نمی‌کند. اگر نمی‌خواهی، جان را در تنظیمات خاموش کن.
        </p>
        <Button className="w-full" onClick={() => navigate('/review')}>مرور کن و جان بگیر</Button>
        <Button variant="ghost" onClick={() => navigate('/')}>بازگشت به مسیر</Button>
      </div>
    );
  }

  if (!q) return null;
  const needsCheck = q.type === 'buildWord';

  return (
    <div className="mx-auto flex min-h-dvh max-w-[720px] flex-col px-4 pt-3">
      <div className="mb-6 flex items-center gap-3">
        <button type="button" aria-label="خروج از درس" onClick={() => navigate(mode === 'review' || mode === 'mistakes' || mode === 'practice' || mode === 'exam' ? '/review' : '/')} className="text-2xl text-muted">✕</button>
        <div className="relative flex-1">
          <ProgressBar value={sessionProgress(state)} />
          {feedback?.grade.correct && feedback.xp > 0 && (
            <span key={state.answered} aria-hidden dir="ltr" className="animate-float-up pointer-events-none absolute top-0 left-1/2 text-sm font-extrabold text-gold">
              +{n(feedback.xp)}
            </span>
          )}
        </div>
        {mode === 'lesson' && progress.settings.hearts && <span className="font-bold whitespace-nowrap text-bad" aria-label="جان">♥ {n(progress.hearts.count)}</span>}
        {state.combo >= 5 && <span key={state.combo === 5 ? 'c5' : 'c'} className="animate-pop font-bold whitespace-nowrap text-cat-trap" aria-label="کمبو">🔥×۲</span>}
      </div>

      <div className="animate-rise flex-1" key={q.id}>
        {q.type === 'match' ? (
          <MatchExercise q={q} onDone={(r) => submit(r)} />
        ) : q.type === 'buildWord' ? (
          <BuildWordExercise q={q} locked={!!feedback} onChange={(r) => setResponse(r)} />
        ) : (
          <ChoiceExercise q={q} selected={selected} locked={!!feedback} onChange={onChoice} />
        )}
      </div>

      <div className="sticky bottom-0 -mx-4 mt-6">
        {feedback ? (
          <div role="status" aria-live="polite" className={`animate-slide-up px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] ${feedback.grade.correct ? 'bg-good-soft' : 'bg-bad-soft'}`}>
            <p className={`mb-1 flex items-center gap-2 text-xl font-extrabold ${feedback.grade.correct ? 'text-good' : 'text-bad'}`}>
              <span aria-hidden className={`animate-bounce-in grid h-8 w-8 place-items-center rounded-full text-base text-white ${feedback.grade.correct ? 'bg-good' : 'bg-bad'}`}>
                {feedback.grade.correct ? '✓' : '✕'}
              </span>
              {feedback.grade.correct ? (feedback.combo ? 'عالی! کمبو 🔥' : feedback.praise) : 'جواب درست:'}
            </p>
            {!feedback.grade.correct && (
              <p className="mb-1 text-lg font-bold">
                {/[Ѐ-ӿ]/.test(feedback.grade.correctAnswer) ? <Cyr>{feedback.grade.correctAnswer}</Cyr> : feedback.grade.correctAnswer}
              </p>
            )}
            {q.tip && !feedback.grade.correct && <p className="mb-3 text-sm text-muted">{q.tip}</p>}
            <div className="mt-1"><ReportButton refId={`question:${q.id}`} text={describeQuestion(q, feedback.grade.correctAnswer)} /></div>
            <Button variant={feedback.grade.correct ? 'good' : 'bad'} className="mt-2 w-full" onClick={next} autoFocus>
              ادامه
            </Button>
          </div>
        ) : (
          needsCheck && (
            <div className="border-t-2 border-line bg-bg px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <Button className="w-full" disabled={!response} onClick={() => response && submit(response)}>
                بررسی
              </Button>
            </div>
          )
        )}
      </div>
    </div>
  );
}
