import { ArrowRight, Clock3 } from 'lucide-react';
import {
  isComplete,
  planQueue,
  statusLabels,
  type PlanTask,
  type StudyPlan,
  type PlanStatus,
} from '@/entities/study-plan';
import { Button } from '@/shared/ui';
import { PlanCompanion, PlanIcon } from './plan-art';

export function TaskDot({
  task,
  onClick,
}: {
  task: PlanTask;
  onClick: () => void;
}) {
  return (
    <button
      className={`plan-task-dot is-${task.status}`}
      aria-label={`${task.title} — ${statusLabels[task.status]}`}
      onClick={onClick}
    >
      <PlanIcon
        name={
          isComplete(task)
            ? task.status === 'mastered'
              ? 'crown'
              : 'check'
            : task.kind
        }
        size={20}
      />
    </button>
  );
}

export function PlanOverview({
  plan,
  subject,
  onQueue,
  onStartTopic,
}: {
  onStartTopic: (unitId: string) => void;
  plan: StudyPlan;
  subject: string;
  onQueue: (mission: string, view?: 'path' | 'list', taskId?: string) => void;
}) {
  const daily = planQueue(plan, 'daily', subject);
  const all = planQueue(plan, 'all', subject);
  const pending = daily.filter((task) => !isComplete(task));
  const units = plan.units.filter(
    (unit) => subject === 'all' || unit.subject === subject,
  );
  const finished = daily.length > 0 && pending.length === 0;
  const skills = all.filter((task) => task.kind !== 'theory');
  const remainingMinutes = pending.reduce((sum, task) => sum + task.minutes, 0);
  const completedUnits = units.filter((unit) =>
    all.filter((task) => task.unitId === unit.id).every(isComplete),
  ).length;
  return (
    <div className="plan-overview">
      <div className="plan-overview__main">
        <section className="plan-hero">
          <div className="plan-hero__copy">
            <h2>
              {finished
                ? 'На сегодня всё. Отличная работа!'
                : daily.length
                  ? 'Ваш следующий шаг — уже в плане'
                  : 'Выберите тему для следующего шага'}
            </h2>
            <p>
              {finished
                ? 'Можно отдохнуть или заглянуть в план на неделю.'
                : daily.length
                  ? 'Немного теории, практика и ещё один шаг к уверенному ОРТ.'
                  : 'Сегодня обязательных заданий нет. Продолжайте в своём темпе.'}
            </p>
            {daily.length > 0 && (
              <>
                <div className="plan-mini-path">
                  {daily.map((task) => (
                    <TaskDot
                      key={task.id}
                      task={task}
                      onClick={() => {
                        onQueue('daily', 'path', task.id);
                      }}
                    />
                  ))}
                </div>
                <div className="plan-hero__meta">
                  <span>
                    {daily.length - pending.length} из {daily.length} завершено
                  </span>
                  {remainingMinutes > 0 && (
                    <span>
                      <Clock3 size={16} />
                      Около {remainingMinutes} мин
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
          <PlanCompanion complete={finished} />
          <div className="plan-hero__actions">
            <Button
              onClick={() => {
                onQueue(pending.length ? 'daily' : 'weekly');
              }}
            >
              {finished ? 'План на неделю' : 'Продолжить'}
              <ArrowRight size={18} />
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                onQueue('all', 'list');
              }}
            >
              Все задания
            </Button>
          </div>
        </section>
        <section className="plan-units" aria-labelledby="plan-units-heading">
          <div className="plan-section-heading">
            <h2 id="plan-units-heading">Планы по темам</h2>
          </div>
          {units.map((unit) => {
            const tasks = all.filter((task) => task.unitId === unit.id);
            const done = tasks.filter(isComplete).length;
            return (
              <section className="plan-unit" key={unit.id}>
                <header className="plan-unit__heading">
                  <div className="plan-unit__copy">
                    <h3>{unit.title}</h3>
                    <span>
                      {done} из {tasks.length} заданий завершено
                    </span>
                  </div>
                  <span className="plan-unit__status">
                    {done === tasks.length ? (
                      <span className="plan-complete-label">Завершено</span>
                    ) : (
                      <span>{Math.round((done / tasks.length) * 100)}%</span>
                    )}
                  </span>
                </header>
                <div id={`plan-unit-${unit.id}`} className="plan-unit__body">
                  <div className="plan-mini-path">
                    {tasks.map((task) => (
                      <TaskDot
                        key={task.id}
                        task={task}
                        onClick={() => {
                          onQueue(unit.id, 'path', task.id);
                        }}
                      />
                    ))}
                    <span className="plan-mini-path__finish">
                      <PlanIcon name="flag" size={22} animated />
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => {
                      onStartTopic(unit.id);
                    }}
                  >
                    {done === tasks.length
                      ? 'Посмотреть результат'
                      : done > 0
                        ? 'Продолжить тему'
                        : 'Начать тему'}
                    <ArrowRight size={17} />
                  </Button>
                </div>
              </section>
            );
          })}
        </section>
      </div>
      <aside className="plan-summary" aria-label="Прогресс плана">
        {plan.outlook && (
          <section className="plan-summary__card">
            <h2>Подготовка к экзамену</h2>
            <p>{plan.outlook.message}</p>
          </section>
        )}
        <section className="plan-summary__card">
          <header>
            <h2>Освоение навыков</h2>
            <span className="plan-summary__art">
              <PlanIcon name="crown" size={36} animated />
            </span>
          </header>
          <dl>
            {(
              [
                'attempted',
                'familiar',
                'proficient',
                'mastered',
              ] as PlanStatus[]
            ).map((status) => (
              <div key={status}>
                <dt>
                  <span className={`plan-status-symbol is-${status}`}>
                    <PlanIcon
                      name={status === 'mastered' ? 'crown' : 'bars'}
                      size={17}
                    />
                  </span>
                  {statusLabels[status]}
                </dt>
                <dd>
                  {skills.filter((task) => task.status === status).length}
                </dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="plan-summary__card">
          <header>
            <h2>Шаги к цели</h2>
            <span className="plan-summary__art">
              <PlanIcon name="flag" size={35} animated />
            </span>
          </header>
          <dl>
            <div>
              <dt>В плане на день</dt>
              <dd>
                {daily.filter(isComplete).length} / {daily.length}
              </dd>
            </div>
            <div>
              <dt>В плане на неделю</dt>
              <dd>
                {planQueue(plan, 'weekly', subject).filter(isComplete).length} /{' '}
                {planQueue(plan, 'weekly', subject).length}
              </dd>
            </div>
            <div>
              <dt>Завершено тем</dt>
              <dd>
                {completedUnits} / {units.length}
              </dd>
            </div>
          </dl>
        </section>
      </aside>
    </div>
  );
}
