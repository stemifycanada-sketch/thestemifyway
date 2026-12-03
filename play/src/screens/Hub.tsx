import { useState, type CSSProperties, type MouseEvent } from 'react';
import { FIRST_GRADE, getSkill, isReviewDue, LAST_GRADE, skillsFor, stageOf, STRAND_ORDER, STRANDS, SUBJECTS, suggestNext, type SkillDef, type Stage, type SubjectId } from '@stemify/engine';
import { Flame, IconArrow, IconSound, MasteryRing, Spark, Sparky, Stars, TopicGlyph, worldClass } from '../components/bits';
import { sound, type Point } from '../fx';
import { LOOK_COLORS, LOOK_EXTRAS, nextUnlock, useLook, type Look } from '../look';
import { levelOf, masteryFor, roundsToday, streakOf, type AppData } from '../store';

interface Props {
  data: AppData;
  now: number;
  onPlay: (skillId: string, mode: 'practice' | 'review', origin: Point) => void;
  onGrownUps: () => void;
  onToggleSound: () => void;
  /** Identifies the student on this device, so a grade they choose is remembered for them only. */
  memoryKey?: string;
  /** Called when the student changes how Sparky looks. */
  onLook: (look: Look) => void;
}

export const STAGE_LABEL: Record<Stage, string> = {
  new: 'New',
  learning: 'Learning',
  practising: 'Practising',
  strong: 'Strong',
  mastered: 'Mastered',
  'locked-in': 'Locked in',
};

const SUBJECT_KEY = 'stemify-play-subject';
const GRADE_KEY = 'stemify-play-grade:';
const SUBJECT_ORDER: SubjectId[] = ['math', 'science'];
const GRADES = Array.from({ length: LAST_GRADE - FIRST_GRADE + 1 }, (_, index) => FIRST_GRADE + index);

/** A grade the student chose instead of their own, if they chose one on this device. */
function savedGrade(memoryKey: string | undefined, own: number): number {
  if (!memoryKey) return own;
  try {
    const saved = Number(window.localStorage.getItem(GRADE_KEY + memoryKey));
    return Number.isInteger(saved) && saved >= FIRST_GRADE && saved <= LAST_GRADE ? saved : own;
  } catch {
    return own;
  }
}

/** The subject chosen last time, so coming back from a round does not jump to another subject. */
function savedSubject(): SubjectId {
  try {
    return window.localStorage.getItem(SUBJECT_KEY) === 'science' ? 'science' : 'math';
  } catch {
    return 'math';
  }
}

const originOf = (event: MouseEvent): Point => ({ x: event.clientX || window.innerWidth / 2, y: event.clientY || window.innerHeight / 2 });

export function Hub({ data, now, onPlay, onGrownUps, onToggleSound, memoryKey, onLook }: Props) {
  const { profile } = data;
  const level = levelOf(data);
  const streak = streakOf(data, now);
  const today = roundsToday(data, now);
  const goalDone = today >= profile.dailyGoal;
  const unlock = nextUnlock(level.level);
  const [dressing, setDressing] = useState(false);
  // What Sparky says: the next small goal, in a sentence.
  const left = profile.dailyGoal - today;
  const say = goalDone
    ? 'Daily goal done. Anything more is a bonus.'
    : today > 0
      ? `${left} more ${left === 1 ? 'round' : 'rounds'} to reach today’s goal.`
      : streak >= 2
        ? `${streak} days in a row. Let’s keep it glowing.`
        : data.history.length === 0
          ? 'Pick a mission and light it up.'
          : 'Ready for a round?';
  const [subject, setSubject] = useState<SubjectId>(savedSubject);
  // Missions follow the student's own grade. Another grade can be opened for catching up or reaching ahead.
  const [grade, setGradeState] = useState<number>(() => savedGrade(memoryKey, profile.grade));
  const setGrade = (choice: number): void => {
    setGradeState(choice);
    if (!memoryKey) return;
    try {
      if (choice === profile.grade) window.localStorage.removeItem(GRADE_KEY + memoryKey);
      else window.localStorage.setItem(GRADE_KEY + memoryKey, String(choice));
    } catch {
      // The choice simply is not remembered.
    }
  };
  const chooseSubject = (choice: SubjectId): void => {
    setSubject(choice);
    try {
      window.localStorage.setItem(SUBJECT_KEY, choice);
    } catch {
      // The choice simply is not remembered.
    }
  };
  const missions = skillsFor(grade, subject);
  const next = suggestNext(data.progress, now, grade, 1, subject)[0];
  const nextSkill = next ? getSkill(next.skillId) : undefined;

  return (
    <div className="hub">
      <header className="topbar">
        <span className="wordmark">
          Stemify
          <Spark size={15} />
          <span className="wordmark__tag">Play</span>
        </span>
        <span className="topbar__actions">
          <button type="button" className="iconbtn" onClick={onToggleSound} aria-pressed={profile.sound} aria-label={profile.sound ? 'Turn sound off' : 'Turn sound on'}>
            <IconSound on={profile.sound} />
          </button>
          <button type="button" className="btn btn--small btn--ghost" onClick={onGrownUps}>
            Grown-ups
          </button>
        </span>
      </header>

      <section className="hello">
        <div className="hello__who">
          <button type="button" className="hello__buddy" onClick={() => setDressing(true)} aria-label="Change how Sparky looks">
            <Sparky mood={goalDone ? 'happy' : 'idle'} size={88} />
          </button>
          <div className="bubble">
            <h1 className="hello__name">Hi, {profile.nickname}</h1>
            <p className="hello__say">{say}</p>
          </div>
        </div>

        <p className="hello__level">
          <span className="hello__badge">Level {level.level}</span>
          <span className="meter meter--spark" role="img" aria-label={`${level.into} of ${level.span} sparks to the next level`}>
            <span style={{ width: `${(level.into / level.span) * 100}%` }} />
          </span>
          <span className="hello__to">
            {level.span - level.into} to go{unlock && unlock.level === level.level + 1 ? `, then a new look for Sparky` : ''}
          </span>
        </p>

        <dl className="hello__stats">
          <div>
            <dt>Sparks</dt>
            <dd>
              <Spark size={18} className="spark--orange" />
              {data.sparks.toLocaleString('en-CA')}
            </dd>
          </div>
          <div>
            <dt>Day streak</dt>
            <dd>
              <Flame size={20} lit={streak > 0} />
              {streak}
            </dd>
          </div>
          <div>
            <dt>Today</dt>
            <dd>
              <span className="goal" role="img" aria-label={`${Math.min(today, profile.dailyGoal)} of ${profile.dailyGoal} rounds done today`}>
                {Array.from({ length: profile.dailyGoal }, (_, index) => (
                  <span key={index} className={'goal__pip' + (index < today ? ' is-done' : '')} />
                ))}
              </span>
            </dd>
          </div>
        </dl>
      </section>

      <div className="pick">
        <div className="pick__subjects" role="group" aria-label="Subject">
          {SUBJECT_ORDER.map((choice) => (
            <button key={choice} type="button" className={'segment' + (subject === choice ? ' is-on' : '')} aria-pressed={subject === choice} onClick={() => chooseSubject(choice)}>
              {SUBJECTS[choice].name}
            </button>
          ))}
        </div>
        <label className="pick__grade" htmlFor="hub-grade">
          <span>Grade</span>
          <select id="hub-grade" value={grade} onChange={(event: { target: { value: string } }) => setGrade(Number(event.target.value))}>
            {GRADES.map((option) => (
              <option key={option} value={option}>
                {option}
                {option === profile.grade ? ' (mine)' : ''}
              </option>
            ))}
          </select>
        </label>
      </div>
      {grade !== profile.grade && (
        <p className="pick__note">
          Showing Grade {grade}. You are in Grade {profile.grade}.{' '}
          <button type="button" className="linkbtn" onClick={() => setGrade(profile.grade)}>
            Back to my grade
          </button>
        </p>
      )}

      {nextSkill && next && (
        <section className={'upnext ' + worldClass(nextSkill.strand)} aria-label="Up next">
          <div className="upnext__mark" aria-hidden="true">
            <TopicGlyph topic={nextSkill.topic} strand={nextSkill.strand} />
          </div>
          <p className="upnext__why">{goalDone ? 'Daily goal done. Anything more is a bonus.' : next.reason === 'review' ? 'Quick review, 4 questions' : next.reason === 'continue' ? 'Pick up where you left off' : 'Something new'}</p>
          <h2 className="upnext__title">{nextSkill.title}</h2>
          <p className="upnext__level">{next.mode === 'review' ? 'Show you still have it' : levelLine(nextSkill, data)}</p>
          <div className="upnext__row">
            <button type="button" className="btn btn--primary btn--big" onClick={(event: MouseEvent) => onPlay(next.skillId, next.mode, originOf(event))}>
              Play
              <IconArrow />
            </button>
            <MasteryRing value={masteryFor(data, next.skillId)} size={56} thickness={6} />
          </div>
        </section>
      )}

      {missions.length === 0 && (
        <section className="area">
          <p className="pick__empty">
            There are no Grade {grade} {SUBJECTS[subject].name.toLowerCase()} missions yet. Try another grade or subject.
          </p>
        </section>
      )}

      {STRAND_ORDER.map((strand) => {
        const skills = missions.filter((skill) => skill.strand === strand);
        if (skills.length === 0) return null;
        const lit = skills.filter((skill) => (data.progress[skill.id]?.cleared ?? 0) >= skill.levels.length).length;
        return (
          <section className={'area ' + worldClass(strand)} key={strand} aria-labelledby={`area-${strand}`}>
            <h2 className="area__title" id={`area-${strand}`}>
              <span className="area__name">{STRANDS[strand].name}</span>
              <span className="area__count">
                {lit} of {skills.length} lit
              </span>
            </h2>
            {/* A trail of stops. Each mission is a stone; the dotted line leads to the next one. */}
            <ol className="trail">
              {skills.map((skill, index) => (
                <li key={skill.id} className={'stop ' + (index % 2 === 0 ? 'stop--left' : 'stop--right')}>
                  {index < skills.length - 1 && (
                    <svg className="stop__link" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      <path d="M0 0C0 62 100 38 100 100" />
                    </svg>
                  )}
                  <MissionStop skill={skill} data={data} now={now} onPlay={onPlay} here={next?.skillId === skill.id} />
                </li>
              ))}
            </ol>
          </section>
        );
      })}

      <footer className="hub__foot">
        <p>Your grown-up can see your stars and progress.</p>
        {data.sample && <p>Preview build. Progress is kept in this browser only.</p>}
      </footer>

      {dressing && <Looks level={level.level} onPick={onLook} onClose={() => setDressing(false)} />}
    </div>
  );
}

/** A small padlock with the level that opens a look. The button's label says it in words. */
function LockTag({ level }: { level: number }) {
  return (
    <span className="swatch__lock" aria-hidden="true">
      <svg width="9" height="11" viewBox="0 0 9 11">
        <path d="M2.2 4.6V3.1a2.3 2.3 0 014.6 0v1.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <rect x="0.6" y="4.4" width="7.8" height="6" rx="1.4" fill="currentColor" />
      </svg>
      {level}
    </span>
  );
}

/** Where the student chooses Sparky's colour and extra. Locked choices say which level opens them. */
function Looks({ level, onPick, onClose }: { level: number; onPick: (look: Look) => void; onClose: () => void }) {
  const look = useLook();
  const choose = (next: Look): void => {
    sound.tap();
    onPick(next);
  };
  return (
    <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="looks-title" onKeyDown={(event: { key: string }) => event.key === 'Escape' && onClose()}>
      <div className="dialog__card looks">
        <div className="looks__stage">
          <Sparky mood="cheer" size={112} />
        </div>
        <h2 id="looks-title">Sparky&rsquo;s look</h2>
        <p>You are on Level {level}. A padlock shows the level that opens a look. Earn sparks to level up.</p>

        <h3 className="looks__label" id="looks-colour">
          Colour
        </h3>
        <div className="looks__row" role="radiogroup" aria-labelledby="looks-colour">
          {LOOK_COLORS.map((option) => {
            const locked = option.level > level;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={look.color === option.id}
                aria-label={locked ? `${option.name}, opens at Level ${option.level}` : option.name}
                disabled={locked}
                className={'swatch' + (look.color === option.id ? ' is-on' : '') + (locked ? ' is-locked' : '')}
                onClick={() => choose({ ...look, color: option.id })}
              >
                <span className="swatch__dot" style={{ background: option.hex }} />
                {locked && <LockTag level={option.level} />}
              </button>
            );
          })}
        </div>

        <h3 className="looks__label" id="looks-extra">
          Extra
        </h3>
        <div className="looks__row" role="radiogroup" aria-labelledby="looks-extra">
          {LOOK_EXTRAS.map((option) => {
            const locked = option.level > level;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={look.extra === option.id}
                aria-label={locked ? `${option.name}, opens at Level ${option.level}` : option.name}
                disabled={locked}
                className={'swatch swatch--extra' + (look.extra === option.id ? ' is-on' : '') + (locked ? ' is-locked' : '')}
                onClick={() => choose({ ...look, extra: option.id })}
              >
                <Sparky size={38} look={{ color: look.color, extra: option.id }} />
                {locked && <LockTag level={option.level} />}
              </button>
            );
          })}
        </div>

        <div className="dialog__actions">
          <button type="button" className="btn btn--primary" onClick={onClose} autoFocus>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function levelLine(skill: SkillDef, data: AppData): string {
  const progress = data.progress[skill.id];
  const level = Math.min(progress?.level ?? 1, skill.levels.length);
  return `Level ${level} of ${skill.levels.length}: ${skill.levels[level - 1]}`;
}

function MissionStop({ skill, data, now, onPlay, here }: { skill: SkillDef; data: AppData; now: number; onPlay: Props['onPlay']; here: boolean }) {
  const progress = data.progress[skill.id];
  const stage: Stage = progress ? stageOf(progress, skill.levels.length) : 'new';
  const due = progress ? isReviewDue(progress, now) : false;
  const mode = due ? 'review' : 'practice';
  const mastery = masteryFor(data, skill.id);
  const lit = (progress?.cleared ?? 0) >= skill.levels.length;
  return (
    <button
      type="button"
      className={'mission mission--' + stage + (lit ? ' is-lit' : '') + (here ? ' is-here' : '')}
      data-grade={skill.grade}
      onClick={(event: MouseEvent) => onPlay(skill.id, mode, originOf(event))}
    >
      <span className="mission__stone" style={{ '--m': mastery } as CSSProperties}>
        <TopicGlyph topic={skill.topic} strand={skill.strand} />
        {lit && (
          <span className="mission__lit" aria-hidden="true">
            <Spark size={14} />
          </span>
        )}
        {here && (
          <span className="mission__buddy" aria-hidden="true">
            <Sparky size={38} mood="happy" />
          </span>
        )}
      </span>
      <span className="mission__text">
        <span className="mission__title">{skill.title}</span>
        <span className="mission__sub">
          {due ? <span className="chip chip--due">Review due</span> : <span className={'chip chip--' + stage}>{STAGE_LABEL[stage]}</span>}
          <Stars count={progress?.stars ?? 0} of={skill.levels.length} size={15} />
          <span className="sr">Mastery {mastery} percent</span>
        </span>
      </span>
    </button>
  );
}
