import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, ChevronDown, List } from 'lucide-react';
import { sessionOptions } from '@/entities/session';
import {
  studyPlanOptions,
  planQueue,
  isComplete,
  type StudyPlan,
} from '@/entities/study-plan';
import { Button, Dropdown, LoadingState } from '@/shared/ui';
import { errorMessage } from '@/shared/api';
import { PlanIcon } from './plan-art';
import { PlanOverview } from './plan-overview';
import { PlanQueue } from './plan-queue';
import { PlanDialog } from './plan-dialog';
import { PlanActivity } from './plan-activity';
import { firstActionableLesson } from '../model/first-lesson';
import { useFirstLesson } from '../model/use-first-lesson';
import './study-plan.css';
import './study-plan-motion.css';
import './study-plan-queue.css';
import './plan-learning.css';
import './first-lesson-guide.css';

export function StudyPlanPage({
  view = 'overview',
  mission = 'daily',
  subject = 'all',
  selectedId,
  firstVisit = false,
}: {
  view?: 'overview' | 'path' | 'list';
  mission?: string;
  subject?: string;
  selectedId?: string;
  firstVisit?: boolean;
}) {
  const query = useQuery(studyPlanOptions());
  const session = useQuery(sessionOptions());
  const guide = useFirstLesson(firstVisit, session.data);
  const navigate = useNavigate();
  const [chooseMission, setChooseMission] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState<string>();
  const [skipEntry, setSkipEntry] = useState(false);
  const plan = query.data;
  if (!plan)
    return query.isError ? (
      <div className="study-plan">
        <div className="plan-empty">
          <PlanIcon name="flag" size={44} />
          <h1>Не удалось открыть план</h1>
          <p role="alert">{errorMessage(query.error)}</p>
          <Button onClick={() => void query.refetch()}>
            Попробовать снова
          </Button>
        </div>
      </div>
    ) : (
      <LoadingState text="Загружаем ваш план…" />
    );
  if (!plan.tasks.length)
    return (
      <div className="study-plan">
        <div className="plan-empty">
          <PlanIcon name="flag" size={44} />
          <h1>Мой план</h1>
          <h2>В плане пока нет заданий</h2>
          <p>Пройдите пробник или тренировку, чтобы проверить свои знания.</p>
          <Link className="ui-button ui-button-primary" to="/probniki">
            Выбрать пробник
          </Link>
        </div>
      </div>
    );
  const subjects = [...new Set(plan.units.map((unit) => unit.subject))];
  const currentSubject = subjects.includes(subject) ? subject : 'all';
  const validMission = [
    'daily',
    'weekly',
    'all',
    ...plan.units.map((unit) => unit.id),
  ].includes(mission)
    ? mission
    : 'daily';
  const tasks = planQueue(plan, validMission, currentSubject);
  const firstLesson = guide.visible
    ? firstActionableLesson(planQueue(plan, 'all'))
    : undefined;
  const missionTitle =
    validMission === 'daily'
      ? 'План на день'
      : validMission === 'weekly'
        ? 'План на неделю'
        : validMission === 'all'
          ? 'Все задания'
          : (plan.units.find((unit) => unit.id === validMission)?.title ??
            'Мой план');
  const activeTask = plan.tasks.find((task) => task.id === activeTaskId);
  function openQueue(
    nextMission: string,
    nextView: 'path' | 'list' = 'path',
    taskId?: string,
  ) {
    void navigate({
      to: '/homework',
      search: {
        ...(guide.visible ? { first: 1 } : {}),
        view: nextView,
        mission: nextMission,
        subject: currentSubject,
        ...(taskId ? { item: taskId } : {}),
      },
    });
  }
  return (
    <div className="study-plan">
      {view === 'overview' && (
        <header className="plan-heading">
          <div>
            <h1>Мой план</h1>
          </div>
          <Dropdown
            className="plan-subject"
            label="Предмет"
            icon={<PlanIcon name="theory" size={22} />}
            value={currentSubject}
            onValueChange={(subject) => {
              void navigate({
                to: '/homework',
                search: { view, mission: 'daily', subject },
              });
            }}
            options={[
              { value: 'all', label: 'Все предметы' },
              ...subjects.map((name) => ({ value: name, label: name })),
            ]}
          />
        </header>
      )}
      {view !== 'overview' && <h1 className="sr-only">{missionTitle}</h1>}
      {view === 'overview' ? (
        <PlanOverview
          plan={plan}
          subject={currentSubject}
          onQueue={openQueue}
          onStartTopic={(unitId) => {
            const unitTasks = planQueue(plan, unitId, currentSubject);
            const next =
              unitTasks.find((task) => !isComplete(task)) ?? unitTasks[0];
            if (next) openQueue(unitId, 'path', next.id);
          }}
        />
      ) : (
        <>
          <div className="plan-toolbar">
            <button
              className="plan-back"
              onClick={() =>
                void navigate({
                  to: '/homework',
                  search: { subject: currentSubject },
                })
              }
            >
              <ArrowLeft size={19} />
              Обзор
            </button>
            <button
              className="plan-mission-control"
              onClick={() => {
                setChooseMission(true);
              }}
            >
              <span className="plan-mission-control__progress">
                {tasks.filter(isComplete).length} / {tasks.length}
              </span>
              <strong>{missionTitle}</strong>
              <ChevronDown size={17} />
            </button>
            <div
              className="plan-view-toggle"
              role="group"
              aria-label="Вид плана"
            >
              <button
                aria-label="Дорожка"
                aria-pressed={view === 'path'}
                onClick={() => {
                  openQueue(validMission, 'path', selectedId);
                }}
              >
                <PlanIcon name="path" size={21} />
              </button>
              <button
                aria-label="Список"
                aria-pressed={view === 'list'}
                onClick={() => {
                  openQueue(validMission, 'list', selectedId);
                }}
              >
                <List size={21} />
              </button>
            </div>
          </div>
          <PlanQueue
            tasks={tasks}
            today={plan.today}
            view={view}
            selectedId={selectedId}
            firstLessonId={firstLesson?.id}
            studentName={session.data?.name}
            onDismissGuide={guide.dismiss}
            onSelect={(id) => {
              openQueue(validMission, view, id);
            }}
            onStart={(task) => {
              setSkipEntry(false);
              setActiveTaskId(task.id);
              openQueue(validMission, view, task.id);
            }}
          />
        </>
      )}
      {chooseMission && (
        <MissionPicker
          plan={plan}
          subject={currentSubject}
          selected={validMission}
          onClose={() => {
            setChooseMission(false);
          }}
          onChoose={(id) => {
            setChooseMission(false);
            openQueue(id, view === 'list' ? 'list' : 'path');
          }}
        />
      )}
      {activeTask && (
        <PlanActivity
          key={activeTask.id}
          task={activeTask}
          skipEntry={skipEntry}
          revision={plan.revision}
          topicTitle={
            plan.units.find((unit) => unit.id === activeTask.unitId)?.title ??
            activeTask.title
          }
          nextTask={
            plan.tasks.filter((task) => task.unitId === activeTask.unitId)[
              plan.tasks
                .filter((task) => task.unitId === activeTask.unitId)
                .findIndex((task) => task.id === activeTask.id) + 1
            ]
          }
          onNext={(task) => {
            if (task.id === firstLesson?.id) guide.dismiss();
            setSkipEntry(true);
            setActiveTaskId(task.id);
            openQueue(validMission, view === 'list' ? 'list' : 'path', task.id);
          }}
          onClose={() => {
            setActiveTaskId(undefined);
          }}
          onStarted={() => {
            if (activeTask.id === firstLesson?.id) guide.dismiss();
          }}
        />
      )}
    </div>
  );
}

function MissionPicker({
  plan,
  subject,
  selected,
  onChoose,
  onClose,
}: {
  plan: StudyPlan;
  subject: string;
  selected: string;
  onChoose: (id: string) => void;
  onClose: () => void;
}) {
  function choice(id: string, title: string, description?: string) {
    const tasks = planQueue(plan, id, subject);
    const done = tasks.filter(isComplete).length;
    return (
      <button
        className={`plan-mission-choice ${selected === id ? 'is-selected' : ''}`}
        key={id}
        onClick={() => {
          onChoose(id);
        }}
        aria-pressed={selected === id}
      >
        <PlanIcon name={id === 'daily' ? 'spark' : 'flag'} size={29} />
        <strong>{title}</strong>
        {description && <span>{description}</span>}
        <small>
          {done} из {tasks.length} завершено
        </small>
        <span className="plan-mission-choice__bar">
          <i
            style={{
              width: `${String(tasks.length ? (done / tasks.length) * 100 : 0)}%`,
            }}
          />
        </span>
      </button>
    );
  }
  return (
    <PlanDialog
      title="Выберите цель"
      description="На день, на неделю или по теме — каждый выполненный шаг учитывается во всех планах."
      wide
      onClose={onClose}
    >
      <div className="plan-mission-grid plan-mission-grid--main">
        {choice(
          'daily',
          'План на день',
          'Задания на сегодня и завтра, а также пропущенные.',
        )}
        {choice(
          'weekly',
          'План на неделю',
          'Ближайшие семь дней и то, что осталось закончить.',
        )}
      </div>
      <h3>Планы по темам</h3>
      <div className="plan-mission-grid">
        {plan.units
          .filter((unit) => subject === 'all' || unit.subject === subject)
          .map((unit) => choice(unit.id, unit.title))}
      </div>
      <Button
        variant="outline"
        fullWidth
        onClick={() => {
          onChoose('all');
        }}
      >
        Посмотреть все задания
      </Button>
    </PlanDialog>
  );
}
