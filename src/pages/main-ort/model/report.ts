import type { Attempt, ExamDefinition, Question } from './exam';

export type AccessLevel = 'free' | 'premium';
export type DataSource = 'real' | 'demo';
export type QuestionOutcome = 'correct' | 'incorrect' | 'skipped';

export const reportConfig = {
  minimumSkillSample: 3,
  reviewPageSize: 10,
} as const;

/** Linear training estimate on the legacy 245-point display scale; not an official conversion. */
export function estimateOrtPoints(correct: number, total: number) {
  if (total <= 0) return 0;
  return Math.round(Math.max(0, Math.min(correct / total, 1)) * 245);
}

export interface QuestionResult {
  question: Question;
  selectedOption: string | null;
  outcome: QuestionOutcome;
}

export interface SkillStats {
  topic: string;
  sectionId: string;
  total: number;
  correct: number;
  incorrect: number;
  skipped: number;
  percent: number;
  sampleSufficient: boolean;
  questionIds: string[];
}

export interface ReportSummary {
  total: number;
  correct: number;
  incorrect: number;
  skipped: number;
  percent: number;
  durationSec: number | null;
}

export interface StudyPlanDay {
  day: number;
  topic: string;
  title: string;
  reason: string;
  format: string;
  durationMin: number;
  check: string;
}

export interface HistoryCandidate {
  attempt: Attempt;
  hasHints: boolean;
  repeatedContent: boolean;
}

export interface TrendPoint {
  attemptId: string;
  completedAtEpochMs: number;
  correct: number;
  total: number;
  percent: number;
}

export interface OrtReport {
  attemptId: string;
  source: DataSource;
  examId: string;
  examVersion: string;
  completedAtEpochMs: number | null;
  summary: ReportSummary;
  questions: QuestionResult[];
  sections: Array<SkillStats & { title: string }>;
  skills: SkillStats[];
  priorities: SkillStats[];
  history: TrendPoint[];
  plan: StudyPlanDay[];
}

function percent(correct: number, total: number) {
  return total > 0 ? Math.round((correct / total) * 100) : 0;
}

function tally(items: QuestionResult[]): ReportSummary {
  const correct = items.filter((item) => item.outcome === 'correct').length;
  const incorrect = items.filter((item) => item.outcome === 'incorrect').length;
  const skipped = items.filter((item) => item.outcome === 'skipped').length;
  return {
    total: items.length,
    correct,
    incorrect,
    skipped,
    percent: percent(correct, items.length),
    durationSec: null,
  };
}

function skillStats(topic: string, items: QuestionResult[]): SkillStats {
  const counts = tally(items);
  return {
    topic,
    sectionId: items[0]?.question.sectionId ?? '',
    total: counts.total,
    correct: counts.correct,
    incorrect: counts.incorrect,
    skipped: counts.skipped,
    percent: counts.percent,
    sampleSufficient: counts.total >= reportConfig.minimumSkillSample,
    questionIds: items.map((item) => item.question.id),
  };
}

function makePlan(skills: SkillStats[]): StudyPlanDay[] {
  const focus = skills
    .filter((skill) => skill.incorrect + skill.skipped > 0)
    .sort((a, b) => b.incorrect + b.skipped - (a.incorrect + a.skipped));
  const fallback = skills[0];
  const stages = [
    [
      'Уточнить затруднение',
      'Проверить ошибки и пропуски',
      15,
      'Назвать вопросы, которые остались непонятными',
    ],
    [
      'Разобрать объяснение',
      'Прочитать решение из банка заданий',
      20,
      'Сформулировать ход решения своими словами',
    ],
    [
      'Повторить основу',
      'Короткая самостоятельная практика',
      20,
      'Решить задания без подсказок',
    ],
    [
      'Проверить применение',
      'Демо занятия на знакомых заданиях',
      25,
      'Сравнить ответ с объяснением',
    ],
    [
      'Вернуться к ошибкам',
      'Повторный разбор',
      15,
      'Объяснить, почему верен выбранный вариант',
    ],
    [
      'Закрепить результат',
      'Практика и самопроверка',
      25,
      'Решить задания без просмотра ответов',
    ],
    [
      'Повторная проверка',
      'Новый пробный вариант при наличии',
      30,
      'Сравнить только сопоставимые попытки',
    ],
  ] as const;
  return stages.map(([title, format, durationMin, check], index) => {
    const skill = focus[index % Math.max(focus.length, 1)] ?? fallback;
    const topic = skill?.topic ?? 'Общая повторная проверка';
    const reason = skill
      ? skill.incorrect + skill.skipped > 0
        ? `В этой попытке: ${String(skill.correct)} из ${String(skill.total)} верно, ${String(skill.incorrect)} ошибок, ${String(skill.skipped)} пропущено.`
        : `В этой попытке: ${String(skill.correct)} из ${String(skill.total)} верно. Проверь результат на другом варианте.`
      : 'В этом варианте нет заданий по отдельным темам.';
    return { day: index + 1, topic, title, reason, format, durationMin, check };
  });
}

export function buildOrtReport(
  exam: ExamDefinition,
  attempt: Attempt,
  source: DataSource,
  earlierAttempts: HistoryCandidate[] = [],
): OrtReport {
  const questions: QuestionResult[] = exam.questions.map((question) => {
    const selectedOption = attempt.answers[question.id] ?? null;
    return {
      question,
      selectedOption,
      outcome: !selectedOption
        ? 'skipped'
        : selectedOption === question.correctOptionId
          ? 'correct'
          : 'incorrect',
    };
  });
  const summary = tally(questions);
  if (attempt.completedAtEpochMs !== undefined)
    summary.durationSec = Math.max(
      0,
      Math.floor(
        (attempt.completedAtEpochMs - attempt.startedAtEpochMs) / 1000,
      ),
    );
  const sections = exam.sections.map((section) => ({
    ...skillStats(
      section.title,
      questions.filter((item) => item.question.sectionId === section.id),
    ),
    sectionId: section.id,
    title: section.title,
  }));
  const skills = [
    ...new Set(exam.questions.map((question) => question.topic)),
  ].map((topic) =>
    skillStats(
      topic,
      questions.filter((item) => item.question.topic === topic),
    ),
  );
  const priorities = [...skills]
    .filter((skill) => skill.incorrect + skill.skipped > 0)
    .sort((a, b) => b.incorrect + b.skipped - (a.incorrect + a.skipped))
    .slice(0, 3);
  const comparable = earlierAttempts
    .filter(
      ({ attempt: candidate, hasHints, repeatedContent }) =>
        candidate.id !== attempt.id &&
        candidate.status === 'completed' &&
        candidate.examId === exam.id &&
        candidate.examVersion === exam.version &&
        !hasHints &&
        !repeatedContent,
    )
    .map(({ attempt: candidate }) => candidate);
  const history = [...comparable, attempt]
    .filter((candidate) => candidate.completedAtEpochMs !== undefined)
    .sort((a, b) => (a.completedAtEpochMs ?? 0) - (b.completedAtEpochMs ?? 0))
    .map((candidate) => {
      const counts = tally(
        exam.questions.map((question) => {
          const selectedOption = candidate.answers[question.id] ?? null;
          return {
            question,
            selectedOption,
            outcome: !selectedOption
              ? 'skipped'
              : selectedOption === question.correctOptionId
                ? 'correct'
                : 'incorrect',
          };
        }),
      );
      return {
        attemptId: candidate.id,
        completedAtEpochMs: candidate.completedAtEpochMs ?? 0,
        correct: counts.correct,
        total: counts.total,
        percent: counts.percent,
      };
    });
  return {
    attemptId: attempt.id,
    source,
    examId: exam.id,
    examVersion: exam.version,
    completedAtEpochMs: attempt.completedAtEpochMs ?? null,
    summary,
    questions,
    sections,
    skills,
    priorities,
    history,
    plan: makePlan(skills),
  };
}

// Editorial preview: multi-case comparison, inequality, function domain,
// relationship analogies and synthesis of two texts. Not calibrated difficulty.
export const freeReviewQuestionIds: ReadonlySet<string> = new Set([
  'math_compare-28',
  'math_choice-17',
  'math_choice-22',
  'verbal-19',
  'verbal-20',
  'reading-26',
  'reading-30',
  'grammar-28',
]);
