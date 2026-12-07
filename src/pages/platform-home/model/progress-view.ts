import type { AccountAttempt } from '@/entities/diagnostic';
import type {
  Goals,
  LearningProgress,
  ProgressOverview,
  ProgressSection,
} from '@/entities/learning';
import type { LearnForecast } from '@/entities/learning-path';
import { pluralRu } from '@/shared/lib/plural-ru';
import { scoreSeries } from './score-series';

const dayFormatter = new Intl.DateTimeFormat('sv-SE', {
  dateStyle: 'short',
  timeZone: 'Asia/Bishkek',
});
const shortDate = new Intl.DateTimeFormat('ru-KG', {
  day: 'numeric',
  month: 'short',
  timeZone: 'Asia/Bishkek',
});
const weekday = new Intl.DateTimeFormat('ru-KG', {
  weekday: 'short',
  timeZone: 'Asia/Bishkek',
});

export const progressSections: Record<ProgressSection, string> = {
  math: 'Математика',
  analogies: 'Аналогии',
  reading: 'Чтение',
  grammar: 'Грамматика',
};

export function dayInBishkek(value: string) {
  return dayFormatter.format(new Date(value));
}

export function progressDate(value: string) {
  return shortDate.format(new Date(value + 'T00:00:00+06:00'));
}

export function scoreLabel(value: number) {
  return String(value) + ' ' + pluralRu(value, ['балл', 'балла', 'баллов']);
}

export function percent(value: number | null) {
  return value === null ? '—' : String(Math.round(value * 100)) + '%';
}

export type ProgressMock = Omit<ProgressOverview['mocks'][number], 'kind'> & {
  kind: AccountAttempt['variant'];
};
export type ProgressView = Omit<ProgressOverview, 'mocks'> & {
  mocks: ProgressMock[];
};

type LegacyData = {
  progress: LearningProgress | undefined;
  goals: Goals | undefined;
  forecast: LearnForecast | undefined;
  attempts: AccountAttempt[];
  serverNow: string | undefined;
};

export function legacyOverview({
  progress,
  goals,
  forecast,
  attempts,
  serverNow,
}: LegacyData): ProgressView {
  const today =
    progress?.today ?? (serverNow ? dayInBishkek(serverNow) : undefined);
  const examDate = goals?.examDate ?? null;
  const daysLeft =
    today && examDate
      ? Math.max(
          0,
          Math.round((Date.parse(examDate) - Date.parse(today)) / 86_400_000),
        )
      : null;
  const attemptsForChart = scoreSeries(attempts);
  const history = forecast?.history ?? [];
  const knownSource = history[0]?.source;
  const knownBasis =
    attemptsForChart.length || knownSource === 'mock'
      ? 'mocks'
      : knownSource === 'diagnostic'
        ? 'diagnostic'
        : 'practice';
  const estimate =
    forecast &&
    history.length > 0 &&
    forecast.estimate.upper - forecast.estimate.lower <= 60
      ? forecast.estimate
      : undefined;
  const zero = { correct: 0, questions: 0 };
  return {
    forecast: {
      low: estimate?.lower ?? 0,
      high: estimate?.upper ?? 0,
      point: estimate ? Math.round((estimate.lower + estimate.upper) / 2) : 0,
      scaleMin: 0,
      scaleMax: 245,
      goal: goals?.mainTargetScore ?? null,
      examDate,
      daysLeft,
      monthDelta: null,
      basis: estimate ? knownBasis : 'none',
      mocksTaken: attemptsForChart.length,
      history: [...history].reverse().map(({ at, lower, upper }) => ({
        date: dayInBishkek(at),
        point: Math.round((lower + upper) / 2),
      })),
    },
    sections: [],
    weakTopics: [],
    topics: [],
    week: {
      days: (progress?.activity ?? []).map((day) => ({
        date: day.date,
        label: weekday.format(new Date(day.date + 'T00:00:00+06:00')),
        minutes: day.minutes,
        tasks: 0,
        isToday: day.date === today,
      })),
      goalMinutesPerDay: goals?.dailyMinutes ?? 30,
      streak: progress?.streak.current ?? 0,
    },
    mocks: attemptsForChart.reverse().map((point) => ({
      id: point.id,
      date: dayInBishkek(point.at),
      kind: point.variant,
      score: point.score,
      sections: { math: zero, analogies: zero, reading: zero, grammar: zero },
    })),
    insight: null,
    recent: [],
  };
}
