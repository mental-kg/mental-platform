import { useQueries, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  Clock3,
  Target,
  CircleHelp,
  CircleCheck,
  CircleMinus,
  CircleAlert,
} from 'lucide-react';
import { CharacterSceneView } from '@/entities/character-scene';
import {
  learnPathOptions,
  learnSubjectsOptions,
  type LearnDiagnostic,
} from '@/entities/learning-path';
import { Button, focusLessonHeading } from '@/shared/ui';
import { MikiCompanion } from '@/shared/ui/miki';
import './diagnostic-summary.css';

const labels = {
  strong: { text: 'Сильно', Icon: CircleCheck },
  medium: { text: 'Средне', Icon: CircleMinus },
  gap: { text: 'Нужно повторить', Icon: CircleAlert },
  insufficient: { text: 'Мало данных', Icon: CircleHelp },
};

export function DiagnosticSummary({
  result,
  lesson = false,
}: {
  result: LearnDiagnostic;
  lesson?: boolean;
}) {
  const subjects = useQuery(learnSubjectsOptions());
  const paths = useQueries({
    queries: (subjects.data?.items ?? []).map(({ slug }) =>
      learnPathOptions(slug),
    ),
  });
  const toPath = (
    <Button asChild className={lesson ? undefined : 'learn-button'}>
      <Link to="/path">Перейти к пути</Link>
    </Button>
  );
  return (
    <section
      className={
        lesson
          ? 'learn-diagnostic-summary learn-diagnostic-summary--lesson lesson-result'
          : 'learn-diagnostic-summary'
      }
    >
      {lesson && (
        <MikiCompanion
          className="miki-result"
          size={160}
          decorative
          state="hello"
        />
      )}
      <h2
        ref={lesson ? focusLessonHeading : undefined}
        tabIndex={lesson ? -1 : undefined}
      >
        Результат диагностики
      </h2>
      {lesson ? (
        <dl className="lesson-result__stats">
          <div>
            <Target size={24} aria-hidden="true" />
            <dt>Приблизительный прогноз балла</dt>
            <dd>
              {result.forecast.lower}–{result.forecast.upper} из 245
            </dd>
          </div>
          <div>
            <Clock3 size={24} aria-hidden="true" />
            <dt>Рекомендуемое время подготовки к ОРТ</dt>
            <dd>Около {result.recommendedDailyMinutes} мин в день</dd>
          </div>
        </dl>
      ) : (
        <div className="learn-diagnostic-metrics">
          <div className="learn-content-card">
            <strong>
              {result.forecast.lower}–{result.forecast.upper} из 245
            </strong>
            <p>Приблизительный прогноз балла</p>
          </div>
          <div className="learn-content-card">
            <strong>Около {result.recommendedDailyMinutes} мин в день</strong>
            <p>Рекомендуемое время подготовки к ОРТ</p>
          </div>
        </div>
      )}
      {lesson && <div className="lesson-result__actions">{toPath}</div>}
      <div className="learn-diagnostic-subjects">
        {subjects.data?.items.map((subject, index) => {
          const sections = paths[index]?.data?.sections ?? [];
          const rating =
            result.subjects.find((item) => item.slug === subject.slug)
              ?.assessment ?? 'insufficient';
          const { text, Icon } = labels[rating];
          const sceneKey = sections[0]?.units[0]?.animationKey;
          return (
            <section key={subject.slug} className="learn-content-card">
              {sceneKey && subject.character.isActive && (
                <CharacterSceneView
                  sceneKey={sceneKey}
                  subject={subject.slug}
                  interactive={false}
                />
              )}
              <h3>{subject.title}</h3>
              <p className="learn-assessment" data-rating={rating}>
                <Icon size={18} aria-hidden="true" /> {text}
              </p>
              <ul>
                {sections.map((section) => {
                  const assessment =
                    result.sections.find((item) => item.slug === section.slug)
                      ?.assessment ?? 'insufficient';
                  const item = labels[assessment];
                  return (
                    <li key={section.slug}>
                      {section.title}
                      <span
                        className="learn-assessment"
                        data-rating={assessment}
                      >
                        <item.Icon size={16} aria-hidden="true" /> {item.text}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      {!lesson && toPath}
    </section>
  );
}
