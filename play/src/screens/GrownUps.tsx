import { useState, type CSSProperties } from 'react';
import { getSkill, isReviewDue, SKILLS, stageOf, STRAND_ORDER, STRANDS, type SkillDef, type Stage } from '@stemify/engine';
import { Spark, Stars } from '../components/bits';
import { lastSevenDays, localDay, masteryFor, streakOf, totals, type AppData, type DayStats } from '../store';
import { STAGE_LABEL } from './Hub';

interface Props {
  data: AppData;
  now: number;
  onBack: () => void;
  onLoadSample: () => void;
  onStartFresh: () => void;
  /** Present when someone is signed in through the portal. Absent in the local preview. */
  account?: {
    /** Who is signed in: an email, or a student's name. */
    label: string;
    role: 'parent' | 'student' | 'staff';
    /** Other students this person can switch to. */
    others: Array<{ id: string; nickname: string }>;
    onSwitch: (studentId: string) => void;
    /** Back to the list of students. Not offered to a student. */
    onChoose?: () => void;
    onSignOut: () => void;
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

const weekday = (day: string): string => new Date(`${day}T12:00:00`).toLocaleDateString('en-CA', { weekday: 'short' });
const longDay = (day: string): string => new Date(`${day}T12:00:00`).toLocaleDateString('en-CA', { weekday: 'long', month: 'short', day: 'numeric' });
const minutes = (ms: number): number => Math.round(ms / 60000);
const percent = (part: number, whole: number): string => (whole === 0 ? '–' : `${Math.round((part / whole) * 100)}%`);

function ago(at: number | null, now: number): string {
  if (at === null) return 'Not yet';
  const days = Math.round((new Date(localDay(now)).getTime() - new Date(localDay(at)).getTime()) / DAY_MS);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
}

export function GrownUps({ data, now, onBack, onLoadSample, onStartFresh, account }: Props) {
  const { profile } = data;
  const sum = totals(data);
  const week = lastSevenDays(data, now);
  const weekMs = week.reduce((total, d) => total + d.stats.ms, 0);
  const weekQuestions = week.reduce((total, d) => total + d.stats.questions, 0);
  const streak = streakOf(data, now);

  const struggling = SKILLS.map((skill) => ({ skill, progress: data.progress[skill.id] }))
    .filter(({ progress }) => progress && progress.attempts >= 6 && progress.correct / progress.attempts < 0.75)
    .sort((a, b) => a.progress!.correct / a.progress!.attempts - b.progress!.correct / b.progress!.attempts)
    .slice(0, 3);
  // The student's own grade, plus anything from another grade they have actually worked on.
  const listed = SKILLS.filter((skill) => skill.grade === profile.grade || (data.progress[skill.id]?.attempts ?? 0) > 0);
  const due = SKILLS.filter((skill) => {
    const progress = data.progress[skill.id];
    return progress ? isReviewDue(progress, now) : false;
  });

  return (
    <div className="parent">
      <header className="topbar topbar--parent">
        <button type="button" className="btn btn--small btn--ghost" onClick={onBack}>
          {account?.role === 'staff' ? 'All students' : 'Back to missions'}
        </button>
        <span className="wordmark">
          Stemify
          <Spark size={15} />
          <span className="wordmark__tag">{account?.role === 'staff' ? 'Teaching desk' : 'Grown-ups'}</span>
        </span>
      </header>

      <div className="parent__body">
        <div className="parent__intro">
          <h1>{profile.nickname}&rsquo;s progress</h1>
          <p>
            Grade {profile.grade}, math and science. {account ? 'Saved to the family portal, and checked by the server as it is played.' : data.sample ? 'This preview starts with a made-up week of practice, then adds whatever is played here.' : 'Everything here comes from rounds played in this preview.'}
          </p>
        </div>

        <dl className="tiles">
          <Tile label="Skills mastered" value={String(sum.mastered)} note={`${sum.started} more in progress`} />
          <Tile label="Accuracy" value={percent(sum.correct, sum.attempts)} note={`${sum.correct} of ${sum.attempts} answers right`} />
          <Tile label="Practice this week" value={`${minutes(weekMs)} min`} note={`${weekQuestions} questions`} />
          <Tile label="Day streak" value={String(streak)} note={streak === 1 ? 'day in a row' : 'days in a row'} />
        </dl>

        <section className="panel" aria-labelledby="week-title">
          <h2 id="week-title">Questions answered, last 7 days</h2>
          <WeekChart week={week} today={localDay(now)} />
        </section>

        <div className="parent__pair">
          <section className="panel" aria-labelledby="hand-title">
            <h2 id="hand-title">Could use a hand</h2>
            {struggling.length === 0 ? (
              <p className="panel__empty">Nothing stands out. Skills appear here when fewer than 3 in 4 answers are right.</p>
            ) : (
              <ul className="handlist">
                {struggling.map(({ skill, progress }) => (
                  <li key={skill.id}>
                    <span className="handlist__title">{skill.title}</span>
                    <span className="handlist__note">
                      {progress!.correct} of {progress!.attempts} right. Working on: {skill.levels[Math.min(progress!.level, skill.levels.length) - 1]}.
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel" aria-labelledby="review-title">
            <h2 id="review-title">Reviews due</h2>
            {due.length === 0 ? (
              <p className="panel__empty">None right now. A mastered skill returns for 4 quick questions after 2, 7, 21 and 60 days.</p>
            ) : (
              <ul className="handlist">
                {due.map((skill) => (
                  <li key={skill.id}>
                    <span className="handlist__title">{skill.title}</span>
                    <span className="handlist__note">Mastered {ago(data.progress[skill.id]?.lastPractisedAt ?? null, now).toLowerCase()}. Four questions check that it stuck.</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="panel" aria-labelledby="skills-title">
          <h2 id="skills-title">Grade {profile.grade} skills</h2>
          <p className="panel__note">Skills from another grade are listed too once they have been practised.</p>
          <div className="tablewrap">
            <table className="skills">
              <thead>
                <tr>
                  <th scope="col">Skill</th>
                  <th scope="col">Stage</th>
                  <th scope="col">Mastery</th>
                  <th scope="col" className="num">
                    Right
                  </th>
                  <th scope="col">Last practised</th>
                </tr>
              </thead>
              {STRAND_ORDER.map((strand) => {
                const rows = listed.filter((skill) => skill.strand === strand);
                if (rows.length === 0) return null;
                return (
                  <tbody key={strand}>
                    <tr className="skills__area">
                      <th scope="colgroup" colSpan={5}>
                        {STRANDS[strand].name}
                      </th>
                    </tr>
                    {rows.map((skill) => (
                      <SkillRow key={skill.id} skill={skill} data={data} now={now} />
                    ))}
                  </tbody>
                );
              })}
            </table>
          </div>
        </section>

        <section className="panel" aria-labelledby="recent-title">
          <h2 id="recent-title">Recent rounds</h2>
          {data.history.length === 0 ? (
            <p className="panel__empty">No rounds yet. They show up here as soon as one is finished.</p>
          ) : (
            <ul className="recent">
              {data.history.slice(0, 6).map((entry) => (
                <li key={entry.at}>
                  <span className="recent__when">{ago(entry.at, now)}</span>
                  <span className="recent__what">
                    {getSkill(entry.skillId).title}
                    {entry.mode === 'review' ? ' (review)' : ''}
                  </span>
                  <span className="recent__score">
                    {entry.correct} of {entry.total}
                  </span>
                  <Stars count={entry.stars} size={14} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {account ? (
          <section className="panel panel--quiet" aria-labelledby="about-title">
            <h2 id="about-title">Your account</h2>
            <p>
              Signed in as {account.label}. What practice keeps about a student: each answer, the time it took and what has been mastered. The family and the teaching team can see it. Nobody else can.
            </p>
            <div className="panel__actions">
              {account.others.map((other) => (
                <button key={other.id} type="button" className="btn btn--small btn--ghost" onClick={() => account.onSwitch(other.id)}>
                  Switch to {other.nickname}
                </button>
              ))}
              {account.onChoose && account.role === 'parent' && (
                <button type="button" className="btn btn--small btn--ghost" onClick={account.onChoose}>
                  All children
                </button>
              )}
              <a className="btn btn--small btn--ghost" href="/portal">
                Family portal
              </a>
              <button type="button" className="btn btn--small btn--ghost" onClick={account.onSignOut}>
                Sign out
              </button>
            </div>
          </section>
        ) : (
  <section className="panel panel--quiet" aria-labelledby="about-title">
            <h2 id="about-title">About this preview</h2>
            <p>
              What the platform keeps about a child: a nickname, a grade and their practice results. No birth date, surname, email or photo. In the full platform this page sits behind your sign-in and reads from the server; here it reads from this browser.
            </p>
            <div className="panel__actions">
              <button type="button" className="btn btn--small btn--ghost" onClick={onLoadSample}>
                Reload the sample week
              </button>
              <button type="button" className="btn btn--small btn--ghost" onClick={onStartFresh}>
                Clear all progress
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="tile">
      <dt>{label}</dt>
      <dd>
        <span className="tile__value">{value}</span>
        <span className="tile__note">{note}</span>
      </dd>
    </div>
  );
}

function SkillRow({ skill, data, now }: { skill: SkillDef; data: AppData; now: number }) {
  const progress = data.progress[skill.id];
  const stage: Stage = progress ? stageOf(progress, skill.levels.length) : 'new';
  const mastery = masteryFor(data, skill.id);
  return (
    <tr>
      <th scope="row">
        <span className="skills__title">{skill.title}</span>
        <span className="skills__goal">{skill.goal}</span>
      </th>
      <td>
        <span className={'chip chip--' + stage}>{STAGE_LABEL[stage]}</span>
      </td>
      <td>
        <span className="skills__mastery">
          <span className="meter" role="img" aria-label={`Mastery ${mastery} percent`}>
            <span style={{ width: `${mastery}%` }} />
          </span>
          <span className="skills__pct">{mastery}%</span>
        </span>
      </td>
      <td className="num">{progress && progress.attempts > 0 ? `${progress.correct}/${progress.attempts}` : '–'}</td>
      <td>{ago(progress?.lastPractisedAt ?? null, now)}</td>
    </tr>
  );
}

/* ---------- Weekly chart: one series, so one colour and no legend ---------- */

function niceMax(value: number): number {
  if (value <= 8) return 8;
  if (value <= 16) return 16;
  if (value <= 24) return 24;
  return Math.ceil(value / 20) * 20;
}

function WeekChart({ week, today }: { week: Array<{ day: string; stats: DayStats }>; today: string }) {
  const [active, setActive] = useState<number | null>(null);
  const top = niceMax(Math.max(...week.map((d) => d.stats.questions)));
  const ticks = [top, top / 2, 0];
  const shown = active === null ? null : week[active];

  return (
    <div className="chart">
      <div className="chart__plot" onPointerLeave={() => setActive(null)}>
        <div className="chart__grid" aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick} className="chart__line" style={{ bottom: `${(tick / top) * 100}%` }}>
              <span className="chart__tick">{tick}</span>
            </span>
          ))}
        </div>
        <div className="chart__bars">
          {week.map(({ day, stats }, index) => (
            <button
              key={day}
              type="button"
              className={'chart__slot' + (active === index ? ' is-active' : '')}
              onPointerEnter={() => setActive(index)}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
              aria-label={`${longDay(day)}: ${stats.questions} questions, ${stats.correct} right`}
            >
              {day === today && stats.questions > 0 && <span className="chart__value" style={{ bottom: `calc(${(stats.questions / top) * 100}% + 4px)` }}>{stats.questions}</span>}
              <span className="chart__bar" style={{ height: `${(stats.questions / top) * 100}%` }} />
            </button>
          ))}
        </div>
        {shown && active !== null && (
          <div className="chart__tip" style={{ '--left': `${((active + 0.5) / week.length) * 100}%` } as CSSProperties} role="status">
            <strong>{shown.stats.questions} questions</strong>
            <span>
              {shown.stats.correct} right, {minutes(shown.stats.ms)} min
            </span>
            <span>{longDay(shown.day)}</span>
          </div>
        )}
      </div>
      <div className="chart__axis" aria-hidden="true">
        {week.map(({ day }) => (
          <span key={day} className={day === today ? 'is-today' : ''}>
            {day === today ? 'Today' : weekday(day)}
          </span>
        ))}
      </div>
      <details className="chart__table">
        <summary>Show as a table</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col" className="num">
                Questions
              </th>
              <th scope="col" className="num">
                Right
              </th>
              <th scope="col" className="num">
                Minutes
              </th>
            </tr>
          </thead>
          <tbody>
            {week.map(({ day, stats }) => (
              <tr key={day}>
                <th scope="row">{longDay(day)}</th>
                <td className="num">{stats.questions}</td>
                <td className="num">{stats.correct}</td>
                <td className="num">{minutes(stats.ms)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
