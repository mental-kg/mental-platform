import type { Page } from '@playwright/test';
import type { Subscription } from '../../src/entities/subscription';
import type { AccountAttempt } from '../../src/entities/diagnostic';
import type { SavedItem } from '../../src/entities/saved';

export const rolloutNow = '2026-11-15T11:45:00Z';
export const rolloutAttemptId = 'a25afd7b-ac43-4ded-8fb9-44b7f3513940';
export const practiceQuestionId = 'math_compare-1000010';
export const preferences = {
  language: 'ru',
  daily_goal_minutes: 15,
  reminders: false,
  reminder_time: '18:00',
  weekly_report: false,
  new_courses: false,
  sound: true,
  updated_at: null,
};
export const rolloutProfile = {
  role: 'student',
  account_status: 'active',
  study_access: true,
  name: 'Айдана Тестовая',
  phone: '+996******123',
  email: 'a***@example.test',
  grade: 11,
  goal: 'Подготовиться к ОРТ',
  subjects: ['math'],
};

export const trial: Subscription = {
  plan: 'trial',
  status: 'trialing',
  source: 'trial',
  isActive: true,
  isTrial: true,
  trialUsed: true,
  trialEndsAt: '2026-11-20T04:00:00Z',
  periodStart: '2026-11-13T04:00:00Z',
  periodEnd: '2026-11-20T04:00:00Z',
  periodEndsOn: '2026-11-20',
  daysLeft: 5,
  secondsLeft: 432_000,
  enforced: false,
  serverNow: rolloutNow,
  actions: [
    { code: 'subscribe', available: false, reason: 'payments_unavailable' },
  ],
};
export const paid: Subscription = {
  ...trial,
  status: 'active',
  plan: 'monthly',
  source: 'manual',
  isTrial: false,
  trialEndsAt: null,
  actions: [
    { code: 'renew', available: false, reason: 'payments_unavailable' },
  ],
};
export const expired: Subscription = {
  ...trial,
  status: 'expired',
  isActive: false,
  daysLeft: 0,
  secondsLeft: 0,
};
export const noSubscription: Subscription = {
  ...expired,
  status: 'none',
  plan: null,
  source: null,
  isTrial: false,
  trialUsed: false,
  trialEndsAt: null,
  periodStart: null,
  periodEnd: null,
  periodEndsOn: null,
};
export const publishedTariffs = {
  promo_enabled: true,
  items: [
    {
      code: 'monthly',
      title: 'На месяц',
      duration_days: 30,
      price_kgs: '3000.00',
      version: 1,
      effective_from: rolloutNow,
    },
    {
      code: 'quarterly',
      title: 'На три месяца',
      duration_days: 90,
      price_kgs: '7500.00',
      version: 1,
      effective_from: rolloutNow,
    },
  ],
};
export const savedPractice: SavedItem = {
  kind: 'bank_item',
  id: practiceQuestionId,
  saved_at: rolloutNow,
  title: 'Доли и проценты',
  section: 'math_compare',
  subject: 'math',
  parent_id: null,
  available: true,
};
export const archivedLesson: SavedItem = {
  kind: 'lesson',
  id: 'archived-lesson',
  saved_at: rolloutNow,
  title: 'Архивный урок',
  section: null,
  subject: 'math',
  parent_id: null,
  available: false,
};
export const selectedTask = {
  id: 'next-math',
  title: 'Доли на числовой прямой',
  kind: 'exercise',
  subject: 'math',
  unitId: 'fractions',
  due: '2026-11-27',
  minutes: 5,
  body: '',
  questions: [],
  status: 'new',
  theory: [],
};

const attempt = (answered: boolean) => ({
  id: rolloutAttemptId,
  setId: 'math-practice',
  subjectId: 'math',
  title: 'Доли и проценты',
  minutes: 6,
  number: 1,
  status: 'active',
  startedAt: rolloutNow,
  finishedAt: null,
  result: null,
  progress: { answered: answered ? 1 : 0, correct: answered ? 1 : 0, total: 1 },
  questions: [
    {
      id: practiceQuestionId,
      position: 1,
      topic: 'Доли',
      prompt: 'Найдите треть от 24.',
      stem: 'Найдите треть от 24.',
      columnA: null,
      columnB: null,
      options: [
        { id: 'А', text: '8' },
        { id: 'Б', text: '12' },
      ],
      review: answered
        ? {
            correct: true,
            selectedOptionId: 'А',
            correctOptionId: 'А',
            correctText: '8',
            explanation: 'Разделите 24 на три равные части.',
            explanationKind: 'option',
            mistake: null,
            solution: '24 : 3 = 8',
          }
        : null,
    },
  ],
});

type MockReply = {
  status?: number;
  json?: unknown;
  headers?: Record<string, string>;
};

export async function rolloutBackend(
  page: Page,
  options: {
    subscription?: Subscription;
    guest?: boolean;
    hasTask?: boolean;
    bank?: SavedItem[];
    points?: AccountAttempt[];
    target?: number | null;
    answered?: boolean;
  } = {},
) {
  const events: unknown[] = [];
  let saved = [...(options.bank ?? [])];
  let settings = { ...preferences };
  let profile = { ...rolloutProfile };
  let signedIn = !options.guest;
  let savedFailure: MockReply | undefined;
  const points = options.points ?? [];
  const responses: Record<string, unknown> = {
    '/subscription': options.subscription ?? trial,
    '/tariffs': publishedTariffs,
    '/bank/sections': [{ section: 'math_compare', count: 12, subject: 'math' }],
    '/courses': { items: [] },
    '/study-plan': {
      today: '2026-11-15',
      revision: 1,
      units: [{ id: 'fractions', title: 'Доли', subject: 'math' }],
      tasks: options.hasTask ? [selectedTask] : [],
    },
    '/practice/sets': { sets: [] },
    ['/practice/attempts/' + rolloutAttemptId]: attempt(
      options.answered ?? false,
    ),
    '/learning/goals': {
      revision: 1,
      mainTargetScore: options.target ?? null,
      subjectTargets: {},
      examDate: options.target ? '2026-11-30' : null,
      dailyMinutes: 15,
      updatedAt: null,
      notice: '',
    },
    '/learning/progress': {
      today: '2026-11-15',
      dailyMinutes: 15,
      goalsSet: true,
      todayMinutes: 10,
      streak: { current: 2, best: 3, activeToday: true },
      activity: [],
      accuracy: { correct: 1, total: 1, percent: 100 },
      subjects: [],
      lastTest: null,
    },
    '/learning/history': { items: [], total: 0, nextOffset: null },
    '/mock-exam/exams': { items: [] },
    '/mock-exam/attempts/active': { attempt: null },
    '/mock-exam/attempts': {
      items: points,
      next_cursor: null,
      server_now: rolloutNow,
    },
    '/mock-exam/entitlements': {
      access_level: 'free',
      capabilities: {},
      expires_at: null,
      server_now: rolloutNow,
    },
    ['/mock-exam/attempts/' + rolloutAttemptId]: {
      id: rolloutAttemptId,
      variant: 'short',
      status: 'completed',
      revision: 1,
      server_now: rolloutNow,
      current_section_id: null,
      sections: [],
      answers: {},
    },
    ['/mock-exam/attempts/' + rolloutAttemptId + '/result']: {
      score: {
        points: 128,
        maximum_points: 245,
        official: false,
        score_kind: 'training_estimate',
        disclaimer: 'Тренировочная оценка',
      },
      summary: {
        correct: 3,
        incorrect: 2,
        skipped: 1,
        total: 6,
        percent: 50,
        duration_sec: 60,
      },
      sections: [
        {
          section_id: 'math_compare',
          title: 'Сравнение величин',
          total: 6,
          correct: 3,
        },
      ],
    },
    '/me/sessions': {
      sessions: [
        {
          id: rolloutAttemptId,
          current: true,
          last_seen_at: rolloutNow,
          created_at: rolloutNow,
        },
      ],
    },
    '/complaints': { items: [] },
  };
  await page.route(/\/(?:auth|backend)-api\//, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/(?:auth|backend)-api/, '');
    const method = req.method();
    if (path === '/analytics/events') {
      events.push(req.postDataJSON() as unknown);
      await route.fulfill({ status: 202, json: { accepted: 1, rejected: 0 } });
      return;
    }
    if (path === '/me') {
      if (!signedIn) {
        await route.fulfill({
          status: 401,
          json: { error: { code: 'unauthorized' } },
        });
        return;
      }
      if (method === 'PATCH')
        profile = {
          ...profile,
          ...(req.postDataJSON() as Partial<typeof profile>),
        };
      await route.fulfill({ json: profile });
      return;
    }
    if (path === '/me/settings') {
      if (method === 'PATCH')
        settings = {
          ...settings,
          ...(req.postDataJSON() as Partial<typeof settings>),
        };
      await route.fulfill({ json: settings });
      return;
    }
    if (path === '/auth/logout-all' || path === '/me/data-deletion-request') {
      signedIn = false;
      await route.fulfill(
        path === '/auth/logout-all'
          ? { status: 204 }
          : {
              status: 202,
              json: { state: 'requested', retain_until: rolloutNow },
            },
      );
      return;
    }
    if (path === '/saved') {
      const kind = url.searchParams.get('kind');
      const items = kind ? saved.filter((item) => item.kind === kind) : saved;
      await route.fulfill({
        json: {
          items,
          used: saved.length,
          limit: 500,
          total: items.length,
          page: 1,
          page_size: 20,
        },
      });
      return;
    }
    if (path.startsWith('/saved/')) {
      if (savedFailure) {
        await route.fulfill(savedFailure);
        return;
      }
      const [, , kind, id] = path.split('/');
      saved = saved.filter((item) => item.kind !== kind || item.id !== id);
      if (method === 'DELETE') await route.fulfill({ status: 204 });
      else {
        saved.unshift(savedPractice);
        await route.fulfill({ json: savedPractice });
      }
      return;
    }
    if (Object.hasOwn(responses, path))
      await route.fulfill({ json: responses[path] });
    else
      await route.fulfill({
        status: 404,
        json: { error: { code: 'not_found' } },
      });
  });
  return {
    events,
    failSaving: (status?: number, code = 'db_busy') => {
      savedFailure =
        status === undefined
          ? undefined
          : { status, json: { error: { code } } };
    },
    settings: () => settings,
  };
}

export function scoreAttempts(count: number): AccountAttempt[] {
  return Array.from({ length: count }, (_, index) => {
    const n = count - index;
    const date = '2026-11-' + String(n).padStart(2, '0') + 'T08:00:00Z';
    return {
      id: 'fcc39fb0-bfa1-43ab-8aac-2243175f' + String(n).padStart(4, '0'),
      variant: n % 2 === 0 ? 'full' : 'short',
      status: 'completed',
      started_at: date,
      completed_at: date,
      score: { points: 90 + n * 12, score_kind: 'training_estimate' },
    };
  });
}
