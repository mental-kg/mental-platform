import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { CircleCheck } from 'lucide-react';
import {
  learnTodayOptions,
  type LearnPlanItem,
} from '@/entities/learning-path';
import { learningGoalsOptions } from '@/entities/learning';
import { learningProgressOptions } from '@/entities/learning';
import planIcon from './assets/practice/bolt.svg';
import timeIcon from './assets/practice/timer.svg';
import practiceIcon from './assets/practice/target.svg';
import './practice-daily-goals.css';
import { MikiCompanion } from '@/shared/ui/miki';

function DailyGoal({
  title,
  icon,
  value,
  total,
}: {
  title: string;
  icon: string;
  value: number;
  total: number;
}) {
  const current = Math.min(value, total);
  return (
    <li className="practice-daily__goal">
      <img src={icon} alt="" width="48" height="48" />
      <div className="practice-daily__content">
        <h3>{title}</h3>
        <div className="practice-daily__meter-row">
          <div
            className="practice-daily__meter"
            role="progressbar"
            aria-label={title}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={current}
          >
            <span
              className="practice-daily__fill"
              style={{
                transform: `scaleX(${String(total > 0 ? current / total : 0)})`,
              }}
            />
          </div>
          <span className="practice-daily__count" aria-hidden="true">
            {value} / {total}
          </span>
          {current === total && (
            <CircleCheck
              size={22}
              className="practice-daily__done"
              aria-label="Выполнено"
            />
          )}
        </div>
      </div>
    </li>
  );
}

const isComplete = (item: LearnPlanItem) => item.status === 'done';

export function PracticeDailyGoals() {
  const plan = useQuery(learnTodayOptions());
  const goals = useQuery(learningGoalsOptions());
  const progress = useQuery(learningProgressOptions());
  const dailyMinutes = goals.data?.dailyMinutes ?? 30;
  const todayTasks = plan.data?.items ?? [];
  const practiceTasks = todayTasks.filter(
    (task) => task.step !== 'theory' && task.step !== 'rework_theory',
  );
  const allComplete = Boolean(
    plan.data &&
    progress.data &&
    goals.data &&
    !plan.isError &&
    !progress.isError &&
    !goals.isError &&
    plan.data.day === progress.data.today &&
    todayTasks.length > 0 &&
    todayTasks.every(isComplete) &&
    dailyMinutes > 0 &&
    progress.data.todayMinutes >= dailyMinutes,
  );
  const today = plan.data?.day ?? '';
  const claimCelebration = () => {
    try {
      const key = 'mental-kimi-daily-celebrated';
      if (localStorage.getItem(key) === today) return false;
      localStorage.setItem(key, today);
      return true;
    } catch {
      return false;
    }
  };
  return (
    <aside className="practice-daily" aria-labelledby="practice-daily-title">
      <div className="practice-daily__heading">
        <h2 id="practice-daily-title">Задания дня</h2>
        <Link to="/path">Все</Link>
      </div>
      {(plan.isPending || progress.isPending || goals.isPending) && (
        <p className="practice-daily__notice" role="status">
          Загружаем прогресс…
        </p>
      )}
      {goals.isError && (
        <p className="practice-daily__notice" role="alert">
          Не удалось загрузить дневную цель. Обнови страницу.
        </p>
      )}
      <ul className="practice-daily__goals">
        {todayTasks.length > 0 && (
          <DailyGoal
            title="Завершите задания на сегодня"
            icon={planIcon}
            value={todayTasks.filter(isComplete).length}
            total={todayTasks.length}
          />
        )}
        {progress.data && goals.data && (
          <DailyGoal
            title={`Проведите ${String(dailyMinutes)} минут за учёбой`}
            icon={timeIcon}
            value={progress.data.todayMinutes}
            total={dailyMinutes}
          />
        )}
        {practiceTasks.length > 0 && (
          <DailyGoal
            title="Закрепите темы на практике"
            icon={practiceIcon}
            value={practiceTasks.filter(isComplete).length}
            total={practiceTasks.length}
          />
        )}
      </ul>
      {allComplete && (
        <MikiCompanion
          className="miki-result"
          size={72}
          decorative
          persistent
          reaction={{ id: today, state: 'celebrate' }}
          claimReaction={claimCelebration}
        />
      )}
      {plan.data && todayTasks.length === 0 && (
        <p className="practice-daily__notice">
          В плане нет заданий на сегодня. Можно выбрать тренировку.
        </p>
      )}
      {(plan.isError || progress.isError) && (
        <div className="practice-daily__notice" role="alert">
          <p>Не удалось обновить задания дня.</p>
          <button
            type="button"
            onClick={() => {
              void plan.refetch();
              void progress.refetch();
            }}
          >
            Попробовать снова
          </button>
        </div>
      )}
    </aside>
  );
}
