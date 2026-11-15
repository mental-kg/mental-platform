import { ArrowRight, Clock3 } from 'lucide-react';
import { useState } from 'react';
import {
  dueLabel,
  isComplete,
  kindLabels,
  statusLabels,
  type PlanTask,
} from '@/entities/study-plan';
import { Button } from '@/shared/ui';
import { PlanIcon, PlanTraveler } from './plan-art';
import { roadLayout } from '../model/road-layout';
import { FirstLessonGuide } from './first-lesson-guide';
import { firstLessonCopy } from '../model/copy.ru';

export function PlanQueue({
  tasks,
  today,
  view,
  selectedId,
  onSelect,
  onStart,
  firstLessonId,
  studentName,
  onDismissGuide,
}: {
  tasks: PlanTask[];
  today: string;
  view: 'path' | 'list';
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  onStart: (task: PlanTask) => void;
  firstLessonId?: string | undefined;
  studentName?: string | null | undefined;
  onDismissGuide?: (() => void) | undefined;
}) {
  const selected =
    tasks.find((task) => task.id === selectedId) ??
    tasks.find((task) => task.id === firstLessonId) ??
    tasks.find((task) => !isComplete(task)) ??
    tasks[0];
  const [completed, setCompleted] = useState(false);
  if (!tasks.length)
    return (
      <div className="plan-empty">
        <PlanIcon name="flag" size={44} />
        <h2>Заданий пока нет</h2>
        <p>Выберите другую тему или откройте все задания.</p>
      </div>
    );
  if (view === 'list') {
    const visible = tasks.filter((task) => isComplete(task) === completed);
    return (
      <section className="plan-list">
        <div
          className="plan-list__tabs"
          role="group"
          aria-label="Статус заданий"
        >
          <button
            aria-pressed={!completed}
            onClick={() => {
              setCompleted(false);
            }}
          >
            Предстоит{' '}
            <span>{tasks.filter((task) => !isComplete(task)).length}</span>
          </button>
          <button
            aria-pressed={completed}
            onClick={() => {
              setCompleted(true);
            }}
          >
            Завершено <span>{tasks.filter(isComplete).length}</span>
          </button>
        </div>
        {visible.length ? (
          <div className="plan-table-wrap">
            <table className="plan-table">
              <thead>
                <tr>
                  <th scope="col">Задание</th>
                  <th scope="col">Срок</th>
                  <th scope="col">Тип</th>
                  <th scope="col">Результат</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((task) => (
                  <tr key={task.id}>
                    <td>
                      <button
                        onClick={() => {
                          onStart(task);
                        }}
                      >
                        <span
                          className={`plan-status-symbol is-${task.status}`}
                        >
                          <PlanIcon name={task.kind} size={20} />
                        </span>
                        <span>
                          <strong>{task.title}</strong>
                          <small>
                            {task.subject} · {task.minutes} мин
                          </small>
                        </span>
                        <ArrowRight size={17} />
                      </button>
                    </td>
                    <td>
                      <span
                        className={
                          !isComplete(task) && task.due < today
                            ? 'plan-overdue'
                            : ''
                        }
                      >
                        {dueLabel(task, today)}
                      </span>
                    </td>
                    <td>{kindLabels[task.kind]}</td>
                    <td>
                      <span className={`plan-status-label is-${task.status}`}>
                        {statusLabels[task.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="plan-empty">
            <PlanIcon name={completed ? 'flag' : 'check'} size={44} />
            <h2>
              {completed
                ? 'Здесь будут ваши результаты'
                : 'Все задания выполнены!'}
            </h2>
            <p>
              {completed
                ? 'Завершите первое задание — оно появится здесь.'
                : 'Выберите следующую цель или повторите пройденное.'}
            </p>
          </div>
        )}
      </section>
    );
  }
  const { positions, track, height } = roadLayout(tasks.length);
  const selectedIndex = Math.max(
    0,
    tasks.findIndex((task) => task.id === selected?.id),
  );
  const selectedPosition = positions[selectedIndex];
  return (
    <section
      className={`plan-path-view ${firstLessonId === selected?.id ? 'plan-path-view--first' : ''}`}
      aria-label="Дорожка заданий"
    >
      <div className="plan-road" style={{ height }}>
        <svg
          className="plan-road__track"
          viewBox={`0 0 320 ${String(height)}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            className="plan-road__edge"
            d={track}
            transform="translate(0 6)"
            fill="none"
            strokeWidth="28"
            strokeLinecap="round"
          />
          <path
            className="plan-road__surface"
            d={track}
            fill="none"
            strokeWidth="28"
            strokeLinecap="round"
          />
        </svg>
        {tasks.map((task, index) => (
          <div
            className="plan-road__step"
            key={task.id}
            style={{
              left: `${String((positions[index]?.x ?? 160) / 3.2)}%`,
              top: positions[index]?.y,
            }}
          >
            <button
              className={`plan-road__node is-${task.status} ${task.id === selected?.id ? 'is-current' : ''}`}
              aria-label={`${task.title} — ${statusLabels[task.status]}`}
              aria-pressed={task.id === selected?.id}
              onClick={() => {
                onSelect(task.id);
              }}
            >
              <PlanIcon
                name={
                  isComplete(task)
                    ? task.status === 'mastered'
                      ? 'crown'
                      : 'check'
                    : task.status === 'familiar' || task.status === 'attempted'
                      ? 'bars'
                      : task.kind
                }
                size={29}
              />
            </button>
          </div>
        ))}
        {selectedPosition && (
          <div
            className="plan-road__traveler"
            style={{
              left: `${String(selectedPosition.x / 3.2)}%`,
              top: selectedPosition.y,
            }}
          >
            <PlanTraveler />
          </div>
        )}
      </div>
      <div className="plan-task-stack">
        {tasks.map((task) =>
          task.id === selected?.id ? (
            <article
              className={`plan-selected ${task.id === firstLessonId ? 'plan-lesson--first' : ''}`}
              key={task.id}
              aria-label={task.title}
            >
              {task.id === firstLessonId && (
                <span className="plan-start-here">
                  {firstLessonCopy.startHere}
                </span>
              )}
              <div className="plan-selected__type">
                <span className={`plan-status-symbol is-${task.status}`}>
                  <PlanIcon name={task.kind} size={20} />
                </span>
                <span>{kindLabels[task.kind]}</span>
                <span
                  className={`plan-selected__due ${!isComplete(task) && task.due < today ? 'plan-overdue' : ''}`}
                >
                  {dueLabel(task, today)}
                </span>
              </div>
              <h2>{task.title}</h2>
              <p>{task.subject}</p>
              {task.reason && <p>{task.reason}</p>}
              {task.id === firstLessonId && onDismissGuide && (
                <FirstLessonGuide
                  name={studentName}
                  onDismiss={onDismissGuide}
                />
              )}
              <div className="plan-selected__action">
                <Button
                  onClick={() => {
                    onStart(task);
                  }}
                >
                  {isComplete(task)
                    ? 'Повторить задание'
                    : task.kind === 'theory'
                      ? 'Читать теорию'
                      : 'Начать задание'}
                </Button>
                <span>
                  <Clock3 size={16} />
                  {task.minutes} мин
                </span>
              </div>
            </article>
          ) : (
            <button
              className="plan-task-row"
              key={task.id}
              onClick={() => {
                onSelect(task.id);
              }}
              aria-label={`${task.title} — ${statusLabels[task.status]}`}
            >
              <span className={`plan-status-symbol is-${task.status}`}>
                <PlanIcon
                  name={
                    isComplete(task)
                      ? task.status === 'mastered'
                        ? 'crown'
                        : 'check'
                      : task.status === 'familiar' ||
                          task.status === 'attempted'
                        ? 'bars'
                        : task.kind
                  }
                  size={19}
                />
              </span>
              <strong>{task.title}</strong>
              {!isComplete(task) && task.due < today && (
                <span className="plan-overdue">Срок прошёл</span>
              )}
            </button>
          ),
        )}
      </div>
    </section>
  );
}
