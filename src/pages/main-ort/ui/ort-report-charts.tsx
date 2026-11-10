import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button, Dropdown } from '@/shared/ui';
import type {
  OrtReport,
  QuestionOutcome,
  ReportSummary,
  SkillStats,
} from '../model/report';

const outcomeLabels: Record<QuestionOutcome, string> = {
  correct: 'Верно',
  incorrect: 'Ошибки',
  skipped: 'Без ответа',
};

export function AnswerDistribution({
  summary,
  onSelect,
}: {
  summary: ReportSummary;
  onSelect: (outcome: QuestionOutcome) => void;
}) {
  const segments = [
    { key: 'correct', count: summary.correct },
    { key: 'incorrect', count: summary.incorrect },
    { key: 'skipped', count: summary.skipped },
  ] as const;
  return (
    <div className="report-distribution">
      <div className="report-distribution-bar" aria-hidden="true">
        {segments.map(({ key, count }) => (
          <span
            key={key}
            data-outcome={key}
            style={{
              width: `${String(summary.total ? (count / summary.total) * 100 : 0)}%`,
            }}
          />
        ))}
      </div>
      <div className="report-distribution-legend">
        {segments.map(({ key, count }) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              onSelect(key);
            }}
            aria-label={`Показать задания: ${outcomeLabels[key].toLowerCase()}, ${String(count)} из ${String(summary.total)}`}
          >
            <span className="report-legend-dot" data-outcome={key} />
            <span>{outcomeLabels[key]}</span>
            <strong>
              {count} из {summary.total}
            </strong>
          </button>
        ))}
      </div>
    </div>
  );
}

export function SectionResults({
  sections,
}: {
  sections: OrtReport['sections'];
}) {
  return (
    <div className="report-section-list">
      {sections.map((section) => (
        <div className="report-section-row" key={section.sectionId}>
          <div className="report-section-row-heading">
            <strong>{section.title}</strong>
            <span>
              {section.correct} из {section.total}
            </span>
          </div>
          <div
            className="report-section-meter"
            role="img"
            aria-label={`${section.title}: ${String(section.correct)} верно, ${String(section.incorrect)} ошибок, ${String(section.skipped)} без ответа`}
          >
            <span
              data-outcome="correct"
              style={{ width: `${String(section.percent)}%` }}
            />
            <span
              data-outcome="incorrect"
              style={{
                width: `${String(section.total ? (section.incorrect / section.total) * 100 : 0)}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export type SkillSort = 'attention' | 'best' | 'program';

export function SkillMap({
  report,
  sort,
  onSortChange,
  selectedTopic,
  onSelectTopic,
  onOpenReview,
}: {
  report: OrtReport;
  sort: SkillSort;
  onSortChange: (value: SkillSort) => void;
  selectedTopic: string | null;
  onSelectTopic: (value: string) => void;
  onOpenReview: (topic: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const skills = [...report.skills];
  if (sort === 'attention')
    skills.sort((a, b) => b.incorrect + b.skipped - (a.incorrect + a.skipped));
  if (sort === 'best') skills.sort((a, b) => b.percent - a.percent);
  const selected = skills.find((skill) => skill.topic === selectedTopic);
  const visible = showAll ? skills : skills.slice(0, 10);
  return (
    <div className="report-skill-layout">
      <div>
        <div className="report-chart-heading">
          <div>
            <h3>Карта навыков</h3>
            <p>Доля верных ответов в этой попытке, включая пропуски.</p>
          </div>
          <Dropdown
            label="Сортировка навыков"
            value={sort}
            onValueChange={(value) => {
              if (
                value === 'attention' ||
                value === 'best' ||
                value === 'program'
              )
                onSortChange(value);
            }}
            options={[
              { value: 'attention', label: 'Требуют внимания' },
              { value: 'best', label: 'Лучше получились' },
              { value: 'program', label: 'По программе' },
            ]}
          />
        </div>
        <div className="report-skill-list">
          {visible.map((skill) => (
            <button
              type="button"
              className="report-skill-row"
              key={skill.topic}
              aria-pressed={selectedTopic === skill.topic}
              onClick={() => {
                onSelectTopic(skill.topic);
              }}
            >
              <span className="report-skill-topline">
                <strong>{skill.topic}</strong>
                <span>
                  {skill.correct} из {skill.total}
                </span>
              </span>
              <span className="report-skill-meter" aria-hidden="true">
                <span style={{ width: `${String(skill.percent)}%` }} />
              </span>
              <small>
                {skill.incorrect} ошибок · {skill.skipped} без ответа
              </small>
            </button>
          ))}
        </div>
        {!showAll && skills.length > visible.length && (
          <Button
            variant="outline"
            onClick={() => {
              setShowAll(true);
            }}
          >
            Показать все темы ({skills.length})
          </Button>
        )}
      </div>
      <div className="report-skill-detail">
        {selected ? (
          <>
            <h3>{selected.topic}</h3>
            <p className="report-skill-observation">
              {selected.total === 0
                ? 'Не проверяли.'
                : !selected.sampleSufficient
                  ? 'Недостаточно данных для вывода по теме.'
                  : `В этой попытке ${String(selected.correct)} из ${String(selected.total)} заданий решены верно.`}
            </p>
            <dl>
              <div>
                <dt>Заданий</dt>
                <dd>{selected.total}</dd>
              </div>
              <div>
                <dt>Верно</dt>
                <dd>{selected.correct}</dd>
              </div>
              <div>
                <dt>Ошибки</dt>
                <dd>{selected.incorrect}</dd>
              </div>
              <div>
                <dt>Без ответа</dt>
                <dd>{selected.skipped}</dd>
              </div>
            </dl>
            <p>Связанные задания: {selected.questionIds.length}</p>
            <Button
              onClick={() => {
                onOpenReview(selected.topic);
              }}
            >
              Смотреть задания <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </>
        ) : (
          <p>Выбери тему на диаграмме, чтобы увидеть результаты и задания.</p>
        )}
      </div>
    </div>
  );
}

export function TrendChart({ points }: { points: OrtReport['history'] }) {
  const [selected, setSelected] = useState(points.length - 1);
  if (points.length < 2)
    return (
      <div className="report-empty-state">
        <h3>Первая точка отсчёта</h3>
        <p>
          Это твоя первая попытка. После следующей проверки здесь появится
          сравнение.
        </p>
      </div>
    );
  const plot = points.map((point, index) => ({
    ...point,
    x: 40 + (index * 520) / (points.length - 1),
    y: 160 - point.percent * 1.3,
  }));
  const chosen = plot[selected] ?? plot[plot.length - 1];
  return (
    <div className="report-trend">
      <div className="report-trend-plot">
        <svg
          viewBox="0 0 600 180"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <line
            x1="40"
            y1="160"
            x2="560"
            y2="160"
            className="report-trend-axis"
          />
          <polyline
            points={plot
              .map((point) => `${String(point.x)},${String(point.y)}`)
              .join(' ')}
            className="report-trend-line"
            fill="none"
            pathLength="1"
          />
        </svg>
        {plot.map((point, index) => (
          <button
            key={point.attemptId}
            className="report-trend-point"
            type="button"
            aria-pressed={selected === index}
            aria-label={`Попытка ${String(index + 1)}: ${String(point.correct)} из ${String(point.total)} верно`}
            style={{
              left: `${String((point.x / 600) * 100)}%`,
              top: `${String((point.y / 180) * 100)}%`,
            }}
            onClick={() => {
              setSelected(index);
            }}
          />
        ))}
      </div>
      {chosen && (
        <p className="report-trend-selected">
          {new Intl.DateTimeFormat('ru-RU', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }).format(chosen.completedAtEpochMs)}
          {' · '}
          {chosen.correct} из {chosen.total} верно ({chosen.percent}%)
        </p>
      )}
      <table className="report-trend-table">
        <caption>Результаты сопоставимых попыток</caption>
        <thead>
          <tr>
            <th scope="col">Попытка</th>
            <th scope="col">Дата</th>
            <th scope="col">Верно</th>
          </tr>
        </thead>
        <tbody>
          {plot.map((point, index) => (
            <tr key={point.attemptId}>
              <th scope="row">{index + 1}</th>
              <td>
                {new Intl.DateTimeFormat('ru-RU', {
                  day: 'numeric',
                  month: 'short',
                }).format(point.completedAtEpochMs)}
              </td>
              <td>
                {point.correct} из {point.total}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function skillSummary(skill: SkillStats) {
  if (skill.total === 0) return 'Не проверяли';
  if (!skill.sampleSufficient) return 'Недостаточно данных';
  return `${String(skill.correct)} из ${String(skill.total)} верно`;
}
