import { useEffect, useRef, useState } from 'react';
import {
  currentItem,
  finishRound,
  getSkill,
  grade,
  isRoundOver,
  richToText,
  startRound,
  submitAnswer,
  type AnswerRecord,
  type MasteryEvent,
  type RoundConfig,
  type RoundState,
  type RoundSummary,
  type SkillProgress,
} from '@stemify/engine';
import { IconArrow, IconClose, Spark, Sparky, TopicGlyph, worldClass } from '../components/bits';
import { AnswerBox, ChoiceInput, FractionBoxes, Keypad, NumberLineInput, OrderInput, ShadeInput, type Result } from '../components/inputs';
import { hasInlineBlank, RichText } from '../components/Rich';
import { VisualModel } from '../components/Visuals';
import { applyKey, emptyDraft, isReady, keyFromKeyboard, toResponse, type Draft, type Key } from '../draft';
import type { AnswerPayload } from '../backend';
import { buzz, centreOf, effects, sound } from '../fx';

interface Props {
  /** Skill, seed, length and mode. Issued by the server when there is one. */
  config: RoundConfig;
  progress: SkillProgress | undefined;
  /** Called with each graded answer, so it can be sent to the server for its own check. */
  onAnswer?: (payload: AnswerPayload) => void;
  onFinish: (result: { progress: SkillProgress; summary: RoundSummary }) => void;
  onQuit: () => void;
}

type Phase = 'answering' | 'correct' | 'incorrect';

/** Set by the bundler. True only in the automated-test build, where the page exposes the current question to the test driver. */
declare const __PREVIEW_TEST__: boolean;

const PRAISE = ['Yes!', 'Nailed it.', 'Exactly right.', 'You got it.', 'Spot on.', 'That works.'];

export function Round({ config, progress, onAnswer, onFinish, onQuit }: Props) {
  const skill = getSkill(config.skillId);
  const mode = config.mode;
  const [round, setRound] = useState<RoundState>(() => startRound(config, progress));
  const [shown, setShown] = useState(() => currentItem(round));
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(shown.item));
  const [phase, setPhase] = useState<Phase>('answering');
  const [note, setNote] = useState<string | null>(null);
  const [record, setRecord] = useState<AnswerRecord | null>(null);
  const [events, setEvents] = useState<MasteryEvent[]>([]);
  const [sparksShown, setSparksShown] = useState(0);
  const [bump, setBump] = useState(0);
  const [leaving, setLeaving] = useState(false);

  const shownAt = useRef(performance.now());
  const focusRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);
  const actionRef = useRef<HTMLButtonElement>(null);

  const item = shown.item;
  const result: Result = phase === 'answering' ? null : phase;
  const ready = isReady(item, draft);
  const stepNumber = phase === 'answering' ? round.step + 1 : round.step;
  const isLast = isRoundOver(round);

  const check = (): void => {
    if (phase !== 'answering' || !ready) return;
    const response = toResponse(draft);
    if (!response) return;
    const graded = grade(item, response);
    if (graded.status === 'invalid' || graded.status === 'almost') {
      setNote(graded.message ?? 'Have another look at that.');
      buzz(20);
      return;
    }
    const correct = graded.status === 'correct';
    const ms = Math.round(performance.now() - shownAt.current);
    const next = submitAnswer(round, correct, ms, Date.now());
    onAnswer?.({ step: round.step, itemId: item.id, response, ms });
    setRound(next.state);
    setRecord(next.record);
    setEvents(next.events);
    setNote(null);
    setPhase(correct ? 'correct' : 'incorrect');

    if (correct) {
      sound.correct(next.state.combo);
      buzz(12);
      const total = next.state.sparks;
      effects.flyTo(centreOf(focusRef.current), centreOf(counterRef.current), 6 + Math.min(next.state.combo, 5) * 2, () => {
        setSparksShown(total);
        setBump((b) => b + 1);
      });
      if (next.events.some((e) => e.type === 'mastered')) {
        sound.fanfare();
        effects.confetti({ x: window.innerWidth / 2, y: window.innerHeight * 0.55 }, 70);
      }
    } else {
      sound.notYet();
    }
  };

  const advance = (): void => {
    if (phase === 'answering') return;
    if (isRoundOver(round)) {
      onFinish(finishRound(round, Date.now()));
      return;
    }
    const next = currentItem(round);
    setShown(next);
    setDraft(emptyDraft(next.item));
    setPhase('answering');
    setRecord(null);
    setEvents([]);
    setNote(null);
    setSparksShown(round.sparks);
    shownAt.current = performance.now();
  };

  const press = (key: Key): void => {
    if (phase !== 'answering') return;
    sound.tap();
    setNote(null);
    setDraft((d) => applyKey(item, d, key));
  };

  // Keyboard: Enter checks or moves on, digits type, 1-4 pick an option.
  const handlers = useRef({ check, advance, press });
  useEffect(() => {
    handlers.current = { check, advance, press };
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        if (phase === 'answering') handlers.current.check();
        else handlers.current.advance();
        return;
      }
      if (phase !== 'answering') return;
      if (item.kind === 'choice' && /^[1-4]$/.test(event.key)) {
        const index = Number(event.key) - 1;
        if (index < item.options.length) setDraft({ kind: 'choice', index });
        return;
      }
      if (item.kind === 'numeric' || item.kind === 'fraction') {
        const key = keyFromKeyboard(event.key);
        if (key) {
          event.preventDefault();
          handlers.current.press(key);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, item]);

  useEffect(() => {
    if (typeof __PREVIEW_TEST__ !== 'undefined' && __PREVIEW_TEST__) {
      (window as unknown as Record<string, unknown>).__stemifyRound = { item, role: shown.role, phase, step: round.step, sparks: round.sparks, length: round.config.length };
    }
  });

  // After checking, move focus to the button that continues, so Enter and screen readers land there.
  useEffect(() => {
    if (phase !== 'answering') actionRef.current?.focus({ preventScroll: true });
  }, [phase]);

  const inline = hasInlineBlank(item.prompt);
  const promptText = richToText(item.prompt);
  // Equations and very short questions are set large; sentences step down so they do not wrap into a wall.
  const promptSize = (inline && promptText.length <= 22) || promptText.length <= 18 ? ' prompt--xl' : promptText.length <= 60 ? ' prompt--lg' : '';

  let inlineBox = undefined;
  if (item.kind === 'numeric' && draft.kind === 'numeric') inlineBox = <AnswerBox text={draft.text} result={result} active />;
  if (item.kind === 'fraction' && draft.kind === 'fraction') {
    inlineBox = <FractionBoxes n={draft.n} d={draft.d} focus={draft.focus} result={result} onFocus={(focus) => setDraft({ ...draft, focus })} />;
  }

  const tag = shown.role === 'retry' ? 'Second chance' : shown.role === 'support' ? 'Warm-up' : mode === 'review' ? 'Quick review' : `Level ${item.level} of ${skill.levels.length}`;
  const retryComing = phase === 'incorrect' && shown.role === 'main' && round.retries.length > 0;
  const levelCleared = events.find((e) => e.type === 'level-cleared') as { type: 'level-cleared'; level: number } | undefined;
  const mastered = events.some((e) => e.type === 'mastered');

  return (
    <div className={'round ' + worldClass(skill.strand)}>
      <div className="round__mark" aria-hidden="true">
        <TopicGlyph topic={skill.topic} strand={skill.strand} />
      </div>

      <header className="hud">
        <button type="button" className="hud__close" onClick={() => setLeaving(true)} aria-label="Leave this round">
          <IconClose />
        </button>
        <ol className="pips" aria-label={`Question ${Math.min(stepNumber, round.config.length)} of ${round.config.length}`}>
          {Array.from({ length: round.config.length }, (_, i) => {
            const answer = round.answers[i];
            const cls = answer ? (answer.correct ? ' is-right' : ' is-wrong') : i === round.answers.length && phase === 'answering' ? ' is-now' : '';
            return <li key={i} className={'pip' + cls} />;
          })}
        </ol>
        {round.combo >= 2 && (
          <span className="hud__combo" key={round.combo}>
            {round.combo} in a row
          </span>
        )}
        <span className="hud__sparks" ref={counterRef} aria-label={`${sparksShown} sparks this round`}>
          <Spark size={18} />
          <span key={bump} className={bump > 0 ? 'bump' : ''}>
            {sparksShown}
          </span>
        </span>
      </header>

      <main className="stage">
        <section className="qcard" key={item.id + shown.role} aria-live="polite">
          <p className="qcard__tag">
            <span className={'tag' + (shown.role !== 'main' ? ' tag--soft' : '')}>{tag}</span>
            <span className="qcard__skill">{skill.title}</span>
          </p>
          <h1 className={'prompt' + promptSize}>
            <RichText rich={item.prompt} blank={inlineBox} />
          </h1>

          <div className="qcard__focus" ref={focusRef}>
            {item.visual && <VisualModel visual={item.visual} />}

            {item.kind === 'numeric' && draft.kind === 'numeric' && !inline && (
              <div className="answer-row">
                {item.prefix && <span className="answer-row__unit">{item.prefix}</span>}
                <AnswerBox text={draft.text} result={result} active />
                {item.suffix && <span className="answer-row__unit">{item.suffix}</span>}
              </div>
            )}
            {item.kind === 'fraction' && draft.kind === 'fraction' && !inline && (
              <div className="answer-row">
                <FractionBoxes n={draft.n} d={draft.d} focus={draft.focus} result={result} onFocus={(focus) => setDraft({ ...draft, focus })} />
              </div>
            )}
            {item.kind === 'choice' && draft.kind === 'choice' && (
              <ChoiceInput
                item={item}
                value={draft.index}
                result={result}
                onChange={(index) => {
                  sound.tap();
                  setDraft({ kind: 'choice', index });
                }}
              />
            )}
            {item.kind === 'shade' && draft.kind === 'shade' && (
              <ShadeInput
                item={item}
                cells={draft.cells}
                result={result}
                onChange={(cells) => {
                  sound.tap();
                  setDraft({ kind: 'shade', cells });
                }}
              />
            )}
            {item.kind === 'numberline' && draft.kind === 'numberline' && (
              <NumberLineInput
                item={item}
                tick={draft.tick}
                result={result}
                onChange={(tick) => {
                  if (tick !== draft.tick) sound.tap();
                  setDraft({ kind: 'numberline', tick });
                }}
              />
            )}
            {item.kind === 'order' && draft.kind === 'order' && (
              <OrderInput
                item={item}
                order={draft.order}
                result={result}
                onChange={(order) => {
                  sound.tap();
                  setDraft({ kind: 'order', order });
                }}
              />
            )}
          </div>

          {note && (
            <p className="note" role="status">
              {note}
            </p>
          )}
        </section>
      </main>

      {phase === 'answering' ? (
        <footer className="actions">
          {(item.kind === 'numeric' || item.kind === 'fraction') && (
            <Keypad onKey={press} extra={item.kind === 'fraction' ? 'swap' : item.decimals > 0 ? 'decimal' : 'none'} disabled={false} />
          )}
          <button type="button" className="btn btn--primary btn--wide" disabled={!ready} onClick={check}>
            Check
          </button>
        </footer>
      ) : (
        <footer className={'sheet sheet--' + phase} role="status">
          {phase === 'correct' ? (
            <div className="sheet__head">
              <span className="sheet__buddy">
                <Sparky mood="cheer" size={56} />
              </span>
              <div>
                <p className="sheet__title">{shown.role === 'retry' ? 'Got it this time.' : PRAISE[(round.step + item.seed) % PRAISE.length]}</p>
                <p className="sheet__sub">
                  +{record?.sparks ?? 0} sparks{round.combo >= 2 ? `, ${round.combo} in a row` : ''}
                </p>
              </div>
            </div>
          ) : (
            <div className="sheet__body">
              <div className="sheet__head">
                <span className="sheet__buddy sheet__buddy--oops">
                  <Sparky mood="oops" size={48} />
                </span>
                <p className="sheet__title">Not yet. Here is one way to see it.</p>
              </div>
              <ol className="steps">
                {item.solution.steps.map((step, i) => (
                  <li key={i}>
                    <RichText rich={step} />
                  </li>
                ))}
              </ol>
              {item.solution.visual && (
                <div className="sheet__visual">
                  <VisualModel visual={item.solution.visual} roomy />
                </div>
              )}
              <p className="sheet__answer">
                <span>Answer</span>
                <strong>
                  <RichText rich={item.solution.answer} />
                </strong>
              </p>
              {retryComing && <p className="sheet__sub">You will get another one like this in a moment.</p>}
            </div>
          )}

          {(levelCleared || mastered) && (
            <p className="sheet__event">
              <Spark size={16} />
              {mastered ? `${skill.title} mastered. It comes back for a quick review in 2 days.` : `Level ${levelCleared?.level} cleared: ${skill.levels[(levelCleared?.level ?? 1) - 1]}`}
            </p>
          )}

          <button type="button" className={'btn btn--wide ' + (phase === 'correct' ? 'btn--primary' : 'btn--ink')} onClick={advance} ref={actionRef}>
            {isLast ? 'See how you did' : phase === 'correct' ? 'Next' : 'Got it'}
            <IconArrow />
          </button>
        </footer>
      )}

      {leaving && (
        <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="leave-title">
          <div className="dialog__card">
            <h2 id="leave-title">Leave this round?</h2>
            <p>Your answers in this round will not be saved.</p>
            <div className="dialog__actions">
              <button type="button" className="btn btn--ghost" onClick={onQuit}>
                Leave
              </button>
              <button type="button" className="btn btn--primary" onClick={() => setLeaving(false)}>
                Keep playing
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

