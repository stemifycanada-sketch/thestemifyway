import { useEffect, useReducer, useRef, useState, type CSSProperties } from 'react';
import { FIRST_GRADE, LAST_GRADE, DEFAULT_ROUND_LENGTH, getSkill, REVIEW_ROUND_LENGTH, type RoundConfig, type RoundSummary, type SkillProgress } from '@stemify/engine';
import { api, ApiError, withRetry, type Account, type AnswerPayload, type ChildHome, type StudentInfo } from './backend';
import { Spark, worldClass } from './components/bits';
import { effects, prefersReducedMotion, sound, type Point } from './fx';
import { DEFAULT_LOOK, loadLook, LookContext, saveLook, type Look } from './look';
import { AskGrownUp, NoStudents, StudentPicker, TurnOnPractice, VerifyFirst, Welcome } from './screens/Account';
import { GrownUps } from './screens/GrownUps';
import { Hub } from './screens/Hub';
import { Results } from './screens/Results';
import { Round } from './screens/Round';
import { loadData, localDay, reducer, saveData, type AppData, levelOf } from './store';

/**
 * Two ways to run:
 *   account - served by the Stemify portal. Parents and students sign in with
 *             their portal accounts, rounds are issued and checked by the
 *             server, and progress is stored in the portal's database.
 *   preview - a static host with no API. Everything stays in this browser.
 * The screens are the same in both; only where the data comes from changes.
 */
type Mode = 'checking' | 'preview' | 'account';

type View =
  | { name: 'hub' }
  | { name: 'grown-ups' }
  | { name: 'round'; key: number; roundId: string | null; config: RoundConfig; progress: SkillProgress | undefined }
  | { name: 'results'; summary: RoundSummary };

interface Wipe {
  origin: Point;
  skillId: string;
}

const CHILD_KEY = 'stemify-play-child';
const SOUND_KEY = 'stemify-play-sound';

const viewFromHash = (): View => (window.location.hash === '#grown-ups' ? { name: 'grown-ups' } : { name: 'hub' });

const remember = (key: string, value: string): void => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable. Nothing depends on it.
  }
};
const recall = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

function randomSeed(): number {
  try {
    return crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
  } catch {
    return Math.floor(Math.random() * 4294967296);
  }
}

/** Shape the server's reply like the data the screens already read. */
function toAppData(home: ChildHome, soundOn: boolean): AppData {
  // The student's real grade, 1 to 12. Kindergarten is shown Grade 1 work.
  const grade = Math.min(Math.max(Math.round(home.child.grade) || FIRST_GRADE, FIRST_GRADE), LAST_GRADE);
  return {
    v: 1,
    profile: { nickname: home.child.nickname, grade, dailyGoal: home.child.dailyGoal, sound: soundOn },
    progress: home.progress,
    sparks: home.sparks,
    days: home.days,
    history: home.history,
    sample: false,
  };
}

export function App() {
  const [mode, setMode] = useState<Mode>('checking');
  const [localData, dispatch] = useReducer(reducer, undefined, (): AppData => loadData(Date.now()));
  const [account, setAccount] = useState<Account | null>(null);
  const [childId, setChildId] = useState<string | null>(null);
  const [home, setHome] = useState<ChildHome | null>(null);
  const [soundOn, setSoundOn] = useState(() => recall(SOUND_KEY) !== 'off');
  const [turningOn, setTurningOn] = useState<StudentInfo | null>(null);
  // True while the parent has opened the list of children on purpose, so the app does not jump straight back to the last one.
  const [choosing, setChoosing] = useState(false);
  const [view, setView] = useState<View>(viewFromHash);
  const [wipe, setWipe] = useState<Wipe | null>(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<{ message: string; retry?: () => void } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const roundKey = useRef(0);
  /** Answers are sent one after another in the background while the child keeps playing. */
  const sending = useRef<Promise<void>>(Promise.resolve());
  const sendError = useRef<unknown>(null);
  /** Guards against a second tap on the last button while the round is being saved. */
  const finishing = useRef(false);
  const now = Date.now();

  // Sparky's look belongs to the student who is playing, on this device.
  const [look, setLook] = useState<Look>(DEFAULT_LOOK);
  // Never show one child's progress under another child's name, not even for the moment it takes to load.
  const data: AppData | null = mode === 'account' ? (home && home.child.id === childId ? toAppData(home, soundOn) : null) : mode === 'preview' ? localData : null;

  const lookKey = mode === 'account' ? childId : 'preview';
  const playerLevel = data ? levelOf(data).level : 1;
  useEffect(() => {
    setLook(lookKey ? loadLook(lookKey, playerLevel) : DEFAULT_LOOK);
  }, [lookKey, playerLevel]);
  const wear = (next: Look): void => {
    setLook(next);
    if (lookKey) saveLook(lookKey, next);
  };

  /* ---------- Start-up: is there an API, and is someone signed in? ---------- */

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!(await api.available())) {
        if (!cancelled) setMode('preview');
        return;
      }
      let signedIn: Account | null = null;
      try {
        signedIn = await api.current();
      } catch {
        // Treated as signed out. Signing in will show what is wrong.
      }
      if (cancelled) return;
      setAccount(signedIn);
      setMode('account');
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Pick the student: the one used last on this device, or the only one. Staff always choose from the list.
  useEffect(() => {
    if (!account || childId || choosing || account.user.role === 'staff') return;
    const playable = account.students.filter((student) => student.practice);
    const remembered = recall(CHILD_KEY);
    const match = playable.find((student) => student.id === remembered) ?? (account.students.length === 1 ? playable[0] : undefined);
    if (match) setChildId(match.id);
  }, [account, childId, choosing]);

  const loadHome = async (id: string): Promise<void> => {
    try {
      setHome(await withRetry(() => api.home(id)));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setAccount(null);
        setChildId(null);
        return;
      }
      // Not found, or practice has been turned off: back to the list instead of a dead end.
      if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
        setChoosing(true);
        setChildId(null);
        setFailure({ message: error.message });
        return;
      }
      setFailure({ message: error instanceof ApiError ? error.message : 'Could not load progress.', retry: () => void loadHome(id) });
    }
  };

  useEffect(() => {
    if (mode !== 'account' || !childId) return;
    setHome(null);
    remember(CHILD_KEY, childId);
    void loadHome(childId);
    // loadHome only uses setters and the id passed in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, childId]);

  /* ---------- Things that are the same in both modes ---------- */

  useEffect(() => {
    if (mode === 'preview') saveData(localData);
  }, [mode, localData]);

  const soundEnabled = mode === 'preview' ? localData.profile.sound : soundOn;
  useEffect(() => {
    sound.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    effects.attach(canvasRef.current);
    const onResize = (): void => effects.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      effects.attach(null);
    };
  }, []);

  useEffect(() => {
    const onHash = (): void => setView((current) => (current.name === 'round' || current.name === 'results' ? current : viewFromHash()));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (next: View): void => {
    setView(next);
    const hash = next.name === 'grown-ups' ? '#grown-ups' : '#play';
    if (next.name !== 'round' && next.name !== 'results' && window.location.hash !== hash) {
      try {
        window.location.hash = hash;
      } catch {
        // Some embeds do not allow it. The view still changes.
      }
    }
    window.scrollTo(0, 0);
  };

  const toggleSound = (): void => {
    if (mode === 'preview') {
      dispatch({ type: 'set-sound', on: !localData.profile.sound });
      return;
    }
    remember(SOUND_KEY, soundOn ? 'off' : 'on');
    setSoundOn(!soundOn);
  };

  /* ---------- Playing a round ---------- */

  /** Flood the screen with the mission's colour from where it was tapped, then start. */
  const play = (skillId: string, roundMode: 'practice' | 'review', origin: Point): void => {
    if (!data || wipe) return;
    const animate = !prefersReducedMotion();
    if (animate) setWipe({ origin, skillId });
    const curtain = new Promise<void>((resolve) => window.setTimeout(resolve, animate ? 430 : 0));

    const begin = (roundId: string | null, config: RoundConfig, progress: SkillProgress | undefined): void => {
      roundKey.current += 1;
      sending.current = Promise.resolve();
      sendError.current = null;
      go({ name: 'round', key: roundKey.current, roundId, config, progress });
      setWipe(null);
    };

    if (mode === 'account' && childId) {
      // The server picks the seed, so it can re-create every question itself.
      Promise.all([api.startRound({ studentId: childId, skillId, mode: roundMode, clientDay: localDay(Date.now()) }), curtain])
        .then(([started]) => begin(started.roundId, started.config, started.progress ?? undefined))
        .catch((error: unknown) => {
          setWipe(null);
          setFailure({ message: error instanceof ApiError ? error.message : 'Could not start that round.' });
        });
      return;
    }
    const config: RoundConfig = { skillId, seed: randomSeed(), length: roundMode === 'review' ? REVIEW_ROUND_LENGTH : DEFAULT_ROUND_LENGTH, mode: roundMode };
    void curtain.then(() => begin(null, config, localData.progress[skillId]));
  };

  const sendAnswer = (roundId: string, payload: AnswerPayload): void => {
    sending.current = sending.current
      .then(async () => {
        if (sendError.current) return;
        await withRetry(() => api.answer(roundId, payload));
      })
      .catch((error: unknown) => {
        sendError.current = error;
      });
  };

  const finish = (roundId: string | null, local: { progress: SkillProgress; summary: RoundSummary }): void => {
    if (mode !== 'account' || !roundId || !childId) {
      dispatch({ type: 'round-finished', progress: local.progress, summary: local.summary, at: Date.now() });
      go({ name: 'results', summary: local.summary });
      return;
    }
    if (finishing.current) return;
    const save = async (): Promise<void> => {
      finishing.current = true;
      setSaving(true);
      setFailure(null);
      try {
        await sending.current;
        if (sendError.current) throw sendError.current;
        // The server's summary is the one that counts.
        const saved = await withRetry(() => api.finish(roundId));
        setHome(await withRetry(() => api.home(childId)));
        go({ name: 'results', summary: saved.summary });
      } catch (error) {
        const offline = error instanceof ApiError && error.status === 0;
        setFailure({
          message: offline ? 'This round is not saved yet. Check your connection.' : error instanceof ApiError ? error.message : 'This round could not be saved.',
          retry: offline ? () => void save() : undefined,
        });
      } finally {
        finishing.current = false;
        setSaving(false);
      }
    };
    void save();
  };

  const signOut = async (): Promise<void> => {
    try {
      await api.logout();
    } catch {
      // Signing out locally still makes sense if the request did not get through.
    }
    setAccount(null);
    setChildId(null);
    setHome(null);
    setTurningOn(null);
    setChoosing(false);
    go({ name: 'hub' });
  };
  const leave = (): void => void signOut();
  const staff = mode === 'account' && account?.user.role === 'staff';

  /* ---------- What to show ---------- */

  const overlays = (
    <>
      {wipe && <div className={'wipe ' + worldClass(getSkill(wipe.skillId).strand)} style={{ '--x': `${wipe.origin.x}px`, '--y': `${wipe.origin.y}px` } as CSSProperties} aria-hidden="true" />}
      {saving && (
        <div className="dialog" role="status">
          <div className="dialog__card dialog__card--quiet">
            <Spark size={22} className="spark--orange spin" />
            <p>Saving your round</p>
          </div>
        </div>
      )}
      {failure && (
        <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="failure-title">
          <div className="dialog__card">
            <h2 id="failure-title">That did not work</h2>
            <p>{failure.message}</p>
            <div className="dialog__actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => {
                  setFailure(null);
                  if (view.name === 'round') go({ name: 'hub' });
                }}
              >
                {view.name === 'round' ? 'Back to missions' : 'Close'}
              </button>
              {failure.retry && (
                <button type="button" className="btn btn--primary" onClick={failure.retry}>
                  Try again
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <canvas className="fx" ref={canvasRef} aria-hidden="true" />
    </>
  );

  const splash = (
    <div className="splash" role="status" aria-label="Loading">
      <Spark size={34} className="spark--orange spin" />
    </div>
  );

  let screen;
  if (mode === 'checking') {
    screen = splash;
  } else if (mode === 'account' && !account) {
    screen = <Welcome onSignedIn={setAccount} />;
  } else if (mode === 'account' && account && !account.user.verified) {
    screen = <VerifyFirst account={account} onSignOut={leave} />;
  } else if (mode === 'account' && account && turningOn) {
    screen = (
      <TurnOnPractice
        student={turningOn}
        onCancel={() => setTurningOn(null)}
        onDone={() => {
          setAccount({ ...account, students: account.students.map((student) => (student.id === turningOn.id ? { ...student, practice: true } : student)) });
          setChildId(turningOn.id);
          setChoosing(false);
          setTurningOn(null);
          go({ name: 'hub' });
        }}
      />
    );
  } else if (mode === 'account' && account && account.students.length === 0) {
    screen = <NoStudents account={account} onSignOut={leave} />;
  } else if (mode === 'account' && account && account.user.role === 'student' && account.students[0] && !account.students[0].practice) {
    screen = <AskGrownUp student={account.students[0]} onSignOut={leave} />;
  } else if (mode === 'account' && account && !childId) {
    screen = (
      <StudentPicker
        account={account}
        onPick={(student) => {
          setChildId(student.id);
          setChoosing(false);
          go({ name: staff ? 'grown-ups' : 'hub' });
        }}
        onTurnOn={setTurningOn}
        onSignOut={leave}
      />
    );
  } else if (!data) {
    screen = splash;
  } else if (view.name === 'grown-ups' || staff) {
    // The teaching team reads progress here. They do not play as a student.
    screen = (
      <GrownUps
        data={data}
        now={now}
        onBack={() => (staff ? setChildId(null) : go({ name: 'hub' }))}
        onLoadSample={() => dispatch({ type: 'load-sample', now: Date.now() })}
        onStartFresh={() => dispatch({ type: 'start-fresh' })}
        account={
          mode === 'account' && account && childId
            ? {
                label: account.user.email ?? account.user.name,
                role: account.user.role,
                others: account.user.role === 'parent' ? account.students.filter((student) => student.practice && student.id !== childId).map((student) => ({ id: student.id, nickname: student.nickname })) : [],
                onSwitch: (id: string) => {
                  setChildId(id);
                  go({ name: 'hub' });
                },
                onChoose:
                  account.user.role === 'student'
                    ? undefined
                    : () => {
                        setChoosing(true);
                        setChildId(null);
                      },
                onSignOut: leave,
              }
            : undefined
        }
      />
    );
  } else if (view.name === 'hub') {
    screen = <Hub key={childId ?? 'preview'} data={data} now={now} onPlay={play} onGrownUps={() => go({ name: 'grown-ups' })} onToggleSound={toggleSound} memoryKey={childId ?? undefined} onLook={wear} />;
  } else if (view.name === 'round') {
    const { roundId } = view;
    screen = (
      <Round
        key={view.key}
        config={view.config}
        progress={view.progress}
        onAnswer={roundId ? (payload) => sendAnswer(roundId, payload) : undefined}
        onFinish={(result) => finish(roundId, result)}
        onQuit={() => go({ name: 'hub' })}
      />
    );
  } else {
    const { summary } = view;
    screen = <Results summary={summary} data={data} now={now} onAgain={(origin) => play(summary.skillId, 'practice', origin)} onHome={() => go({ name: 'hub' })} />;
  }

  return (
    <LookContext.Provider value={look}>
      <div className="app">
        {screen}
        {overlays}
      </div>
    </LookContext.Provider>
  );
}
