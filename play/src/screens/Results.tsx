import { useEffect, useState, type MouseEvent } from 'react';
import { getSkill, type RoundSummary } from '@stemify/engine';
import { IconArrow, MasteryRing, Spark, Sparky, StarShape, worldClass } from '../components/bits';
import { effects, prefersReducedMotion, sound, type Point } from '../fx';
import { roundsToday, type AppData } from '../store';

interface Props {
  summary: RoundSummary;
  data: AppData;
  now: number;
  onAgain: (origin: Point) => void;
  onHome: () => void;
}

/** Count from 0 to `target` over `ms`, for the sparks total. */
function useCountUp(target: number, ms: number, delay: number): number {
  const [value, setValue] = useState(prefersReducedMotion() ? target : 0);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let frame = 0;
    const start = performance.now() + delay;
    const tick = (now: number): void => {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      setValue(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ms, delay]);
  return value;
}

function headline(summary: RoundSummary): string {
  if (summary.mode === 'review') return summary.reviewPassed ? 'Still got it.' : 'Worth another look.';
  if (summary.events.some((e) => e.type === 'mastered')) return 'Skill mastered.';
  if (summary.stars === 3) return 'Brilliant round.';
  if (summary.stars === 2) return 'Solid round.';
  return 'Round done.';
}

export function Results({ summary, data, now, onAgain, onHome }: Props) {
  const skill = getSkill(summary.skillId);
  const sparks = useCountUp(summary.totalSparks, 900, 700);
  // The ring starts at the old mastery and sweeps to the new one.
  const [ringValue, setRingValue] = useState(summary.masteryBefore);
  const today = roundsToday(data, now);
  const goalDone = today >= data.profile.dailyGoal;
  const cleared = summary.events.filter((e) => e.type === 'level-cleared') as Array<{ type: 'level-cleared'; level: number }>;
  const mastered = summary.events.some((e) => e.type === 'mastered');

  useEffect(() => {
    const timers = [window.setTimeout(() => setRingValue(summary.masteryAfter), 900)];
    for (let i = 0; i < summary.stars; i++) timers.push(window.setTimeout(() => sound.star(i), 250 + i * 220));
    if (summary.stars === 3 || mastered) {
      timers.push(window.setTimeout(() => effects.confetti({ x: window.innerWidth / 2, y: window.innerHeight * 0.3 }, mastered ? 90 : 50), 900));
    }
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [summary, mastered]);

  return (
    <div className={'results ' + worldClass(skill.strand)}>
      <div className="results__card">
        <div className="results__top">
          <Sparky mood={summary.stars === 3 ? 'cheer' : 'happy'} size={84} />
          <div className="results__stars" role="img" aria-label={`${summary.stars} of 3 stars`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={'results__star' + (i < summary.stars ? ' is-on' : '')} style={{ animationDelay: `${250 + i * 220}ms` }}>
                <StarShape on={i < summary.stars} size={46} />
              </span>
            ))}
          </div>
        </div>

        <h1 className="results__title">{headline(summary)}</h1>
        <p className="results__skill">{skill.title}</p>

        <dl className="results__stats">
          <div>
            <dt>Right</dt>
            <dd>
              {summary.correct}
              <span> of {summary.total}</span>
            </dd>
          </div>
          <div>
            <dt>Best run</dt>
            <dd>
              {summary.bestCombo}
              <span> in a row</span>
            </dd>
          </div>
          <div>
            <dt>Sparks</dt>
            <dd>
              <Spark size={18} className="spark--orange" />
              {sparks}
            </dd>
          </div>
        </dl>

        <div className="results__mastery">
          <MasteryRing value={ringValue} size={84} thickness={9} />
          <div>
            <p className="results__mastery-title">
              Mastery {summary.masteryBefore === summary.masteryAfter ? `${summary.masteryAfter}` : `${summary.masteryBefore} to ${summary.masteryAfter}`}
            </p>
            {cleared.map((event) => (
              <p key={event.level} className="results__event">
                <Spark size={14} className="spark--orange" />
                Level {event.level} cleared: {skill.levels[event.level - 1]}
              </p>
            ))}
            {mastered && <p className="results__event">A short review comes up in 2 days to lock it in.</p>}
            {summary.mode === 'review' && <p className="results__event">{summary.reviewPassed ? 'Next review is further away now.' : 'The top level is open again for a little more practice.'}</p>}
            {cleared.length === 0 && !mastered && summary.mode === 'practice' && <p className="results__event">Sparks include {summary.bonusSparks} for finishing the round.</p>}
          </div>
        </div>

        {goalDone && (
          <p className="results__goal">
            {today === data.profile.dailyGoal ? `That is your daily goal: ${today} of ${today} rounds.` : `${today} rounds today. Your goal was ${data.profile.dailyGoal}.`} A good place to stop for today.
          </p>
        )}

        <div className="results__actions">
          <button type="button" className={'btn btn--wide ' + (goalDone ? 'btn--ghost' : 'btn--primary')} onClick={(event: MouseEvent) => onAgain({ x: event.clientX, y: event.clientY })}>
            Play again
          </button>
          <button type="button" className={'btn btn--wide ' + (goalDone ? 'btn--primary' : 'btn--ghost')} onClick={onHome}>
            Back to missions
            {goalDone && <IconArrow />}
          </button>
        </div>
      </div>
    </div>
  );
}
