import { http, HttpResponse } from 'msw';
import { env } from '@/shared/config';

function authorized(cookies: Record<string, string | undefined>) {
  return ['student', 'email'].includes(cookies.mental_auth_demo ?? '');
}
const deny = () =>
  HttpResponse.json({ error: { code: 'unauthorized' } }, { status: 401 });

export const learningProgressHandlers = [
  http.get(`${env.authApiUrl}/learning/progress`, ({ cookies }) => {
    if (!authorized(cookies)) return deny();
    const dates = [
      '2026-11-05',
      '2026-11-06',
      '2026-11-07',
      '2026-11-08',
      '2026-11-09',
      '2026-11-10',
      '2026-11-11',
    ];
    return HttpResponse.json({
      today: '2026-11-11',
      dailyMinutes: 30,
      goalsSet: false,
      todayMinutes: 0,
      streak: { current: 0, best: 0, activeToday: false },
      activity: dates.map((date) => ({
        date,
        minutes: 0,
        activities: 0,
        goalReached: false,
      })),
      accuracy: { correct: 0, total: 0, percent: null },
      subjects: [],
      lastTest: null,
    });
  }),
  http.get(`${env.authApiUrl}/learning/history`, ({ cookies }) =>
    authorized(cookies)
      ? HttpResponse.json({ items: [], total: 0, nextOffset: null })
      : deny(),
  ),
];
