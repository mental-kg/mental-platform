import type { Page, Route } from '@playwright/test';
import type {
  LearnPath,
  LearnQuestion,
  LearnSessionKind,
  LearnSubject,
  LearnUnit,
} from '@/entities/learning-path';

export const learnDay = '2026-11-27';
const subjectInfo = {
  math: {
    title: 'Математика',
    name: 'Пи',
    slug: 'pi',
    ortPart: 'math',
    prefix: 'pi',
  },
  analogies: {
    title: 'Аналогии',
    name: 'Ана и Лог',
    slug: 'ana-log',
    ortPart: 'verbal_logic',
    prefix: 'an',
  },
  grammar: {
    title: 'Грамматика',
    name: 'Ё',
    slug: 'yo',
    ortPart: 'grammar',
    prefix: 'gr',
  },
  reading: {
    title: 'Чтение',
    name: 'Китеп',
    slug: 'kitep',
    ortPart: 'verbal_logic',
    prefix: 'rd',
  },
} as const;

const colors = [
  { name: 'sky', main: '#0593C6', shadow: '#04709A', on: '#FFFFFF' },
  { name: 'violet', main: '#7F5AF0', shadow: '#5B3CC4', on: '#FFFFFF' },
  { name: 'green', main: '#0E9384', shadow: '#0A6E63', on: '#FFFFFF' },
  { name: 'red', main: '#F0603E', shadow: '#C2401F', on: '#FFFFFF' },
] as const;

export function learningUnit(
  subject: LearnSubject,
  number: number,
  state: LearnUnit['state'],
  title: string,
): LearnUnit {
  const animationKey = `${subjectInfo[subject].prefix}_u${String(number).padStart(2, '0')}`;
  return {
    slug: `${subject}-u${String(number).padStart(2, '0')}`,
    number,
    title,
    state,
    color: colors[(number - 1) % colors.length] ?? colors[0],
    animationKey,
    characterAnimation: {
      key: animationKey,
      name: title,
      loop: null,
      tap: null,
    },
    closedByTest: state === 'closed_by_test',
    reason: state === 'locked' ? 'Сначала пройди основы' : null,
  };
}

export const learningSubjects = Object.entries(subjectInfo).map(
  ([slug, info]) => ({
    slug: slug as LearnSubject,
    title: info.title,
    published: true,
    ortPart: info.ortPart,
    character: { slug: info.slug, name: info.name, isActive: true },
    unitsClosed: 0,
    unitsTotal: slug === 'math' ? 5 : 2,
    assessment: 'medium' as const,
  }),
);

export const learningEstimate = {
  lower: 142,
  upper: 158,
  notice: 'Приблизительная оценка для подготовки.',
  official: false as const,
};

export function learningPath(
  subject: LearnSubject,
  state: LearnUnit['state'] = 'learning',
  title = 'Свойства чисел',
): LearnPath {
  const info = learningSubjects.find((entry) => entry.slug === subject);
  if (!info) throw new Error('Unknown subject in learning fixture');
  const key = `${subjectInfo[subject].prefix}_cp1`;
  return {
    subject: info,
    version: 3,
    sections: [
      {
        slug: `${subject}-s1`,
        label: 'Секция 1',
        title: subject === 'math' ? 'Числа и основы алгебры' : info.title,
        assessment: 'medium',
        sectionTest: {
          title: 'Тест секции',
          status: 'open',
          color: {
            name: 'gold',
            main: '#F5B800',
            shadow: '#C98F00',
            on: '#3D2A00',
          },
          animationKey: key,
          characterAnimation: {
            key,
            name: 'Тест секции',
            loop: null,
            tap: null,
          },
        },
        units: [
          learningUnit(
            subject,
            1,
            state,
            subject === 'math' ? title : 'Первый юнит',
          ),
          learningUnit(
            subject,
            2,
            state === 'closed' ? 'available' : 'locked',
            subject === 'math' ? 'Обыкновенные дроби' : 'Второй юнит',
          ),
          ...(subject === 'math'
            ? [
                learningUnit(subject, 3, 'locked', 'Проценты'),
                learningUnit(subject, 4, 'locked', 'Десятичные дроби'),
                learningUnit(subject, 5, 'locked', 'Линейные уравнения'),
              ]
            : []),
        ],
      },
    ],
  };
}

export function learningReads(
  day = learnDay,
  title?: string,
  options: {
    mathState?: LearnUnit['state'];
    step?: string | null;
    planDone?: boolean;
  } = {},
) {
  const entry = learningPath('math', options.mathState, title);
  const rest = ['analogies', 'grammar', 'reading'] as const;
  const paths = [
    entry,
    ...rest.map((subject) => learningPath(subject, 'available')),
  ];
  const step = options.step === undefined ? 'practice' : options.step;
  const body: Record<string, unknown> = {
    '/learn/me': {
      xp: 340,
      streak: {
        current: 6,
        best: 9,
        activeToday: true,
        lastActive: day,
        freezesLeft: 1,
      },
      dailyMinutes: 40,
      daysUntilExam: 74,
    },
    '/learn/subjects': { items: learningSubjects },
    '/learn/plan/today': {
      day,
      dailyMinutes: 40,
      plannedMinutes: 10,
      outlook: null,
      items: [
        {
          key: `unit:math-u01:${step ?? 'entry'}`,
          kind: 'unit_step',
          status: options.planDone ? 'done' : 'pending',
          reason: 'Текущий учебный шаг',
          minutes: 10,
          subjectSlug: 'math',
          unitSlug: 'math-u01',
          sectionSlug: 'math-s1',
          step,
        },
      ],
    },
    '/learn/forecast': {
      estimate: learningEstimate,
      history: [],
      focusUnits: ['math-u01', 'math-u02'],
    },
    '/learn/mistakes': {
      groups: [
        {
          code: 'place_value',
          items: [
            {
              itemId: 'p-1',
              unitSlug: 'math-u01',
              source: 'practice',
              correctDays: 1,
            },
          ],
        },
      ],
    },
    '/learn/diagnostic/result': {
      finishedAt: `${day}T09:00:00Z`,
      sections: paths.map((path) => ({
        slug: `${path.subject.slug}-s1`,
        correct: 2,
        samples: 3,
        assessment: 'medium',
      })),
      subjects: learningSubjects.map((subject) => ({
        slug: subject.slug,
        correct: 2,
        samples: 3,
        assessment: 'medium',
      })),
      abilities: [],
      forecast: learningEstimate,
      recommendedDailyMinutes: 30,
    },
  };
  for (const path of paths) {
    body[`/learn/subjects/${path.subject.slug}/path`] = path;
    body[`/learn/library/${path.subject.slug}`] = {
      subject: path.subject.slug,
      units: path.sections.flatMap((section) =>
        section.units.map(({ slug, title: name }) => ({
          slug,
          title: name,
          sectionSlug: section.slug,
          source: { book: 'Сборник ОРТ', startPage: 12 },
          theory: [
            {
              kind: 'summary',
              text: 'Повтори основные правила.',
              steps: [],
              itemId: null,
              url: null,
            },
          ],
        })),
      ),
    };
    for (const section of path.sections)
      for (const unit of section.units) {
        body[`/learn/units/${unit.slug}`] = {
          ...unit,
          sectionSlug: section.slug,
          subjectSlug: path.subject.slug,
          currentStep:
            unit.state === 'available'
              ? 'entry'
              : unit.state === 'learning'
                ? step
                : unit.state === 'mini_test'
                  ? 'mini_test'
                  : unit.state === 'fixing'
                    ? 'fixing'
                    : unit.state === 'reopened'
                      ? 'rework_theory'
                      : null,
          nextStep: null,
          prerequisites:
            unit.state === 'locked'
              ? section.units
                  .filter(({ number }) => number === 1)
                  .map(({ slug, title: name, state }) => ({
                    slug,
                    title: name,
                    state,
                  }))
              : [],
        };
      }
  }
  return body;
}

export function learnFixtureQuestion(
  id: string,
  stem: string,
  passageId: string | null = null,
): LearnQuestion {
  return {
    id,
    stem,
    section: 'math',
    topic: 'Свойства чисел',
    difficulty: 3,
    columnA: null,
    columnB: null,
    passageId,
    options: [
      { id: 'А', text: 'Чётное' },
      { id: 'Б', text: 'Нечётное' },
    ],
    figure: null,
    answerKind: null,
    answerFormat: null,
    hint: null,
  };
}

export const testSessionId = '373e5f7a-c4b7-48ca-8e15-d176e7a5870a';

export async function installLearnReads(
  page: Page,
  responses: Record<string, unknown> = learningReads(),
) {
  await page.route('**/auth-api/learn/**', (route) =>
    respondWithLearnReads(route, responses),
  );
}

export function respondWithLearnReads(
  route: Route,
  responses: Record<string, unknown>,
) {
  const path = new URL(route.request().url()).pathname.replace('/auth-api', '');
  if (route.request().method() === 'GET' && Object.hasOwn(responses, path))
    return route.fulfill({ json: responses[path] });
  return route.fallback();
}

export const testLearnSession = ({
  kind,
  questions,
  id = testSessionId,
  unitSlug = 'math-u01',
  sectionSlug = 'math-s1',
}: {
  kind: LearnSessionKind;
  questions: LearnQuestion[];
  id?: string;
  unitSlug?: string | null;
  sectionSlug?: string | null;
}) => ({
  id,
  kind,
  unitSlug,
  sectionSlug,
  sequence: 0,
  answeredItemIds: [] as string[],
  questions,
  passages: [],
  total: questions.length,
  serverNow: new Date().toISOString(),
  deadlineAt: null as string | null,
  finishedAt: null as string | null,
});
