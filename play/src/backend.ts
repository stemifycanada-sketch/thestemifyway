import type { AnswerRecord, MasteryEvent, Response, RoundConfig, RoundSummary, SkillProgress } from '@stemify/engine';
import type { DayStats, HistoryEntry } from './store';

/**
 * Calls to the Stemify portal API. Stemify Play uses the portal's own accounts:
 * a parent signs in with their email, a student with the username their parent
 * made for them. The session lives in an httpOnly cookie that the browser sends
 * by itself; page code only holds the anti-forgery token the portal hands out.
 */

export interface PortalUser {
  id: string;
  name: string;
  email: string | null;
  role: 'parent' | 'student' | 'staff';
  verified: boolean;
}

/** A student record from the portal, as the practice app sees it. */
export interface StudentInfo {
  id: string;
  name: string;
  nickname: string;
  grade: number;
  gradeLabel: string;
  /** True once a parent has turned practice on for this student. */
  practice: boolean;
}

export interface Account {
  user: PortalUser;
  students: StudentInfo[];
}

export interface ChildInfo {
  id: string;
  nickname: string;
  grade: number;
  dailyGoal: number;
}

export interface ChildHome {
  child: ChildInfo;
  progress: Record<string, SkillProgress>;
  sparks: number;
  days: Record<string, DayStats>;
  history: HistoryEntry[];
}

export interface StartedRound {
  roundId: string;
  config: RoundConfig;
  progress: SkillProgress | null;
}

export interface AnswerPayload {
  step: number;
  itemId: string;
  response: Response;
  ms: number;
}

/** status 0 means the request never reached the server. */
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface SessionReply {
  user: PortalUser | null;
  csrf: string | null;
}

let csrf: string | null = null;

async function call<T>(method: string, path: string, body?: unknown, timeoutMs = 12000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (csrf && method !== 'GET') headers['X-CSRF-Token'] = csrf;
  let response: globalThis.Response;
  try {
    response = await fetch('/api' + path, {
      method,
      credentials: 'same-origin',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, 'Could not reach Stemify. Check your connection and try again.');
  } finally {
    window.clearTimeout(timer);
  }
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // Not JSON: handled as a failure below.
  }
  if (!response.ok) {
    const message = (data as { error?: unknown } | null)?.error;
    throw new ApiError(response.status, typeof message === 'string' ? message : 'Something went wrong. Try again.');
  }
  return data as T;
}

const students = async (): Promise<StudentInfo[]> => (await call<{ students: StudentInfo[] }>('GET', '/play/students')).students;

/** A signed-in user who has not verified their email yet has an account but cannot see students. */
const accountFor = async (user: PortalUser): Promise<Account> => ({ user, students: user.verified ? await students() : [] });

export const api = {
  /** True when this page is served by the Stemify portal. False on a static host, where the app runs as a local preview. */
  async available(): Promise<boolean> {
    try {
      const status = await call<{ ok?: boolean }>('GET', '/play/status', undefined, 4000);
      return status?.ok === true;
    } catch {
      return false;
    }
  },
  /** The signed-in account, or null when nobody is signed in. */
  async current(): Promise<Account | null> {
    const session = await call<SessionReply>('GET', '/session');
    csrf = session.csrf;
    return session.user ? accountFor(session.user) : null;
  },
  async login(input: { identifier: string; password: string }): Promise<Account> {
    const session = await call<SessionReply>('POST', '/auth/login', input);
    csrf = session.csrf;
    if (!session.user) throw new ApiError(401, 'Sign in again.');
    return accountFor(session.user);
  },
  async logout(): Promise<void> {
    try {
      await call<unknown>('POST', '/auth/logout', {});
    } finally {
      csrf = null;
    }
  },
  students,
  /** A parent turns practice on for one of their children. */
  enable: (studentId: string) => call<{ ok: boolean }>('POST', `/play/students/${studentId}/enable`, { consent: true }),
  home: (studentId: string) => call<ChildHome>('GET', `/play/students/${studentId}/home`),
  startRound: (input: { studentId: string; skillId: string; mode: 'practice' | 'review'; clientDay: string }) => call<StartedRound>('POST', '/play/rounds', input),
  answer: (roundId: string, payload: AnswerPayload) => call<{ correct: boolean; record: AnswerRecord; events: MasteryEvent[]; step: number }>('POST', `/play/rounds/${roundId}/answers`, payload),
  finish: (roundId: string) => call<{ summary: RoundSummary; progress: SkillProgress }>('POST', `/play/rounds/${roundId}/finish`, {}),
};

/** Try a call a few times before giving up, for the saves that happen in the background. */
export async function withRetry<T>(work: () => Promise<T>, tries = 3): Promise<T> {
  let last: unknown;
  for (let attempt = 0; attempt < tries; attempt++) {
    try {
      return await work();
    } catch (error) {
      last = error;
      // Only a connection problem is worth repeating. A refusal from the server will be refused again.
      if (!(error instanceof ApiError) || error.status !== 0) throw error;
      await new Promise((resolve) => window.setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw last;
}
