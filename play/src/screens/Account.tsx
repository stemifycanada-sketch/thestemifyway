import { useState, type ReactNode } from 'react';
import { Spark, Sparky } from '../components/bits';
import { api, ApiError, type Account, type StudentInfo } from '../backend';

const PORTAL = '/portal';
const messageOf = (error: unknown): string => (error instanceof ApiError ? error.message : 'Something went wrong. Try again.');

function Wordmark({ tag }: { tag: string }) {
  return (
    <span className="wordmark">
      Stemify
      <Spark size={15} />
      <span className="wordmark__tag">{tag}</span>
    </span>
  );
}

function Gate({ tag, pitch, children, onSignOut }: { tag: string; pitch: ReactNode; children: ReactNode; onSignOut?: () => void }) {
  return (
    <div className="gate">
      <header className="topbar">
        <Wordmark tag={tag} />
        {onSignOut && (
          <div className="topbar__actions">
            <button type="button" className="btn btn--small btn--ghost" onClick={onSignOut}>
              Sign out
            </button>
          </div>
        )}
      </header>
      <div className="gate__body">
        <div className="gate__pitch">{pitch}</div>
        {children}
      </div>
    </div>
  );
}

/* ---------- Sign in, with the same account as the family portal ---------- */

export function Welcome({ onSignedIn }: { onSignedIn: (account: Account) => void }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: { preventDefault: () => void }): Promise<void> => {
    event.preventDefault();
    if (busy) return;
    if (!identifier.trim() || !password) {
      setError('Enter your email or student username, and your password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await api.login({ identifier: identifier.trim(), password }));
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  };

  return (
    <Gate
      tag="Play"
      pitch={
        <>
          <Sparky mood="happy" size={64} />
          <h1>Math and science practice that feels like play.</h1>
          <p>For Grades 1 to 12. Students play short missions at their own grade. Parents see what has been mastered and where a hand is needed.</p>
        </>
      }
    >
      <form className="card" onSubmit={submit} noValidate>
        <h2>Sign in</h2>
        <p className="card__note">Use your family portal sign-in. Parents use their email. Students use the username their parent made for them.</p>
        <label className="field" htmlFor="account-identifier">
          <span>Email or student username</span>
          <input id="account-identifier" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={254} required value={identifier} onChange={(e: { target: { value: string } }) => setIdentifier(e.target.value)} />
        </label>
        <label className="field" htmlFor="account-password">
          <span>Password</span>
          <input id="account-password" type="password" autoComplete="current-password" maxLength={128} required value={password} onChange={(e: { target: { value: string } }) => setPassword(e.target.value)} />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn--primary btn--wide" disabled={busy}>
          {busy ? 'One moment' : 'Sign in'}
        </button>
        <a className="linkbtn" href={PORTAL}>
          New here, or forgot your password? Open the family portal
        </a>
      </form>
    </Gate>
  );
}

/* ---------- Signed in, but something has to happen in the portal first ---------- */

export function VerifyFirst({ account, onSignOut }: { account: Account; onSignOut: () => void }) {
  return (
    <Gate tag="Play" onSignOut={onSignOut} pitch={<h1>One quick check first.</h1>}>
      <div className="card">
        <h2>Verify your email</h2>
        <p className="card__note">We sent a link to {account.user.email ?? 'your email'}. Open it, then come back here and sign in again. You can ask for a new link in the family portal.</p>
        <a className="btn btn--primary btn--wide" href={PORTAL}>
          Open the family portal
        </a>
      </div>
    </Gate>
  );
}

export function NoStudents({ account, onSignOut }: { account: Account; onSignOut: () => void }) {
  const staff = account.user.role === 'staff';
  return (
    <Gate tag="Play" onSignOut={onSignOut} pitch={<h1>{staff ? 'No students yet.' : `Welcome, ${account.user.name.split(' ')[0]}. Who is playing?`}</h1>}>
      <div className="card">
        <h2>{staff ? 'Nothing to show yet' : 'Add your child first'}</h2>
        <p className="card__note">{staff ? 'Students appear here once their parents have added them in the family portal.' : 'Children are added in the family portal. Add your child there, then come back to turn on practice.'}</p>
        <a className="btn btn--primary btn--wide" href={PORTAL}>
          Open the family portal
        </a>
      </div>
    </Gate>
  );
}

/** A student whose parent has not turned practice on yet. */
export function AskGrownUp({ student, onSignOut }: { student: StudentInfo; onSignOut: () => void }) {
  return (
    <Gate
      tag="Play"
      onSignOut={onSignOut}
      pitch={
        <>
          <Sparky size={64} />
          <h1>Almost there, {student.nickname}.</h1>
        </>
      }
    >
      <div className="card">
        <h2>Ask your grown-up</h2>
        <p className="card__note">Your parent or guardian needs to turn practice on for you. They sign in here with their own email, choose your name and say yes. Then sign in again and your missions will be waiting.</p>
      </div>
    </Gate>
  );
}

/* ---------- A parent turns practice on for one child ---------- */

export function TurnOnPractice({ student, onDone, onCancel }: { student: StudentInfo; onDone: () => void; onCancel: () => void }) {
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: { preventDefault: () => void }): Promise<void> => {
    event.preventDefault();
    if (busy) return;
    if (!consent) {
      setError('Tick the box to confirm you are their parent or guardian.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.enable(student.id);
      onDone();
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  };

  return (
    <Gate
      tag="Grown-ups"
      pitch={
        <>
          <h1>Turn on practice for {student.nickname}?</h1>
          <p>Practice adapts to how {student.nickname} answers. To do that we keep each answer, the time it took and what has been mastered. You and {student.nickname}&rsquo;s teachers can see that progress. Nobody else can.</p>
        </>
      }
    >
      <form className="card" onSubmit={submit} noValidate>
        <h2>
          {student.name}, {student.gradeLabel}
        </h2>
        <label className="check" htmlFor="practice-consent">
          <input id="practice-consent" type="checkbox" checked={consent} onChange={(e: { target: { checked: boolean } }) => setConsent(e.target.checked)} />
          <span>I am this child&rsquo;s parent or guardian, and I agree to Stemify keeping their practice results so they can use Stemify Play.</span>
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn--primary btn--wide" disabled={busy}>
          {busy ? 'One moment' : 'Turn on practice'}
        </button>
        <button type="button" className="linkbtn" onClick={onCancel}>
          Not now
        </button>
      </form>
    </Gate>
  );
}

/* ---------- Choose who is playing (parent) or whose progress to open (staff) ---------- */

export function StudentPicker({ account, onPick, onTurnOn, onSignOut }: { account: Account; onPick: (student: StudentInfo) => void; onTurnOn: (student: StudentInfo) => void; onSignOut: () => void }) {
  const staff = account.user.role === 'staff';
  const listed = staff ? account.students.filter((student) => student.practice) : account.students;
  return (
    <Gate
      tag={staff ? 'Teaching desk' : 'Play'}
      onSignOut={onSignOut}
      pitch={
        <>
          <h1>{staff ? 'Whose practice?' : 'Who is playing?'}</h1>
          {staff && <p>Open a student to see what they have practised and mastered. Students whose parents have not turned practice on are not listed.</p>}
        </>
      }
    >
      <div className="card">
        {listed.length === 0 && <p className="card__note">No student has practice turned on yet.</p>}
        <ul className="picker">
          {listed.map((student) => (
            <li key={student.id}>
              {student.practice ? (
                <button type="button" className="btn btn--wide picker__child" onClick={() => onPick(student)}>
                  <Sparky size={34} />
                  <span>{staff ? student.name : student.nickname}</span>
                  <small>{student.gradeLabel}</small>
                </button>
              ) : (
                <button type="button" className="btn btn--wide btn--ghost picker__child" onClick={() => onTurnOn(student)}>
                  <span>{student.nickname}</span>
                  <small>Turn on practice</small>
                </button>
              )}
            </li>
          ))}
        </ul>
        {!staff && (
          <a className="linkbtn" href={PORTAL}>
            Add a child in the family portal
          </a>
        )}
      </div>
    </Gate>
  );
}
