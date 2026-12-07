import { useEffect, useRef, type CSSProperties } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { GraduationCap } from 'lucide-react';
import {
  formatMainTargetScore,
  learningGoalsOptions,
  learningProgressOptions,
} from '@/entities/learning';
import { subjectLabels, type Session } from '@/entities/session';
import { pluralRu } from '@/shared/lib/plural-ru';
import './home-goal-card.css';

function useCountUp(value: number, durationMs: number, delayMs: number) {
  const node = useRef<HTMLSpanElement>(null);
  const played = useRef(false);
  useEffect(() => {
    const element = node.current;
    if (!element || played.current) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) {
      played.current = true;
      return;
    }
    const start = performance.now() + delayMs;
    let frame: number;
    element.textContent = '0';
    const finish = () => {
      cancelAnimationFrame(frame);
      element.textContent = String(value);
      played.current = true;
    };
    const tick = (now: number) => {
      const progress = Math.max(0, Math.min(1, (now - start) / durationMs));
      if (progress === 1) {
        finish();
        return;
      }
      element.textContent = String(
        Math.round(value * (1 - (1 - progress) ** 3)),
      );
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    motion.addEventListener('change', finish);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener('change', finish);
    };
  }, [value, durationMs, delayMs]);
  return node;
}

function GoalScore({ value }: { value: number }) {
  const count = useCountUp(value, 1400, 200);
  return <span ref={count}>{value}</span>;
}

export function HomeGoalCard({ profile }: { profile: Session }) {
  const progress = useQuery(learningProgressOptions());
  const goals = useQuery(learningGoalsOptions());
  const score = progress.data?.lastTest?.score ?? null;
  const target = goals.data?.mainTargetScore ?? null;
  const targetLabel = goals.data
    ? formatMainTargetScore(goals.data)
    : target === null
      ? null
      : String(target);
  const fraction = score !== null && target ? Math.min(1, score / target) : 0;
  const reached = fraction === 1;
  const scoreLabel =
    score === null
      ? 'Балла пока нет'
      : `${String(score)} ${pluralRu(score, ['балл', 'балла', 'баллов'])}${targetLabel ? ' из ' + targetLabel + ' баллов' : ''}${reached ? '. Цель достигнута' : ''}`;

  return (
    <section className="home-goal" aria-labelledby="home-goal-title">
      <div className="home-goal__head">
        <div className="home-goal__ring" role="img" aria-label={scoreLabel}>
          <svg viewBox="0 0 104 104" aria-hidden="true">
            <circle cx="52" cy="52" r="45" />
            {fraction > 0 && (
              <circle
                className="home-goal__ring-fill"
                cx="52"
                cy="52"
                r="45"
                pathLength="100"
                style={{ strokeDashoffset: 100 - fraction * 100 }}
              />
            )}
          </svg>
          <div className="home-goal__ring-text" aria-hidden="true">
            <strong>
              {score === null ? '—' : <GoalScore value={score} />}
            </strong>
            {score !== null && target !== null && (
                <span>{reached ? 'Цель достигнута' : `из ${targetLabel} баллов`}</span>
            )}
          </div>
        </div>
        <div className="home-goal__details">
          <p className="home-goal__label">Ваша цель</p>
          <h2 id="home-goal-title">{profile.goal || 'Цель не задана'}</h2>
          {profile.grade !== null && (
            <p className="home-goal__grade">
              <GraduationCap size={16} aria-hidden="true" /> {profile.grade}{' '}
              класс
            </p>
          )}
          {progress.isSuccess && score === null && (
            <Link to="/probniki">Пройти диагностику</Link>
          )}
          {score !== null && goals.isSuccess && target === null && (
            <Link to="/progress" hash="learning-goals">
              Указать целевой балл
            </Link>
          )}
        </div>
      </div>
      {profile.subjects.length > 0 && (
        <ul className="home-goal__subjects">
          {profile.subjects.map((subject, index) => {
            const data = progress.data?.subjects.find(
              ({ id }) => id === subject,
            );
            const percent = data?.lessonsTotal
              ? Math.min(100, (data.lessonsCompleted / data.lessonsTotal) * 100)
              : null;
            const name = subjectLabels[subject];
            return (
              <li key={subject}>
                <div className="home-goal__subject">
                  <span>{name}</span>
                  <span aria-hidden="true">
                    {percent === null ? '—' : `${String(Math.round(percent))}%`}
                  </span>
                </div>
                <div
                  className="home-goal__bar"
                  role="progressbar"
                  aria-label={name}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={
                    percent === null ? undefined : Math.round(percent)
                  }
                  aria-valuetext={
                    percent === null ? 'Нет данных о прогрессе' : undefined
                  }
                >
                  {percent !== null && (
                    <span
                      style={
                        {
                          '--goal-progress': percent / 100,
                          animationDelay: `${String(450 + index * 100)}ms`,
                        } as CSSProperties
                      }
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
