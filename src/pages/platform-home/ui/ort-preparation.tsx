import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight, Check, ChevronRight, Clock3, Play } from 'lucide-react';
import type { LearningOverview } from '@/entities/learning';
import { countLabel } from '../model/today-plan';
import './ort-preparation.css';

export function OrtPreparation({ data }: { data: LearningOverview }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const activities = data.subjects.flatMap((subject) => {
    const activity = data.practice.find(
      (item) => item.subjectId === subject.id,
    );
    return activity
      ? [
          {
            ...activity,
            name: subject.name,
            completed: data.history.some(
              (entry) => entry.id === `practice:${activity.id}`,
            ),
          },
        ]
      : [];
  });
  const selected =
    activities.find((item) => item.id === selectedId) ??
    activities.find((item) => !item.completed) ??
    activities[0];
  const completed = activities.filter((item) => item.completed).length;
  return (
    <section className="today-practice" aria-labelledby="ort-preparation-title">
      <div className="today-section-heading">
        <h2 id="ort-preparation-title">Твой план на сегодня</h2>
        <span role="status">
          {completed}/{activities.length} выполнено
        </span>
      </div>
      <p className="ort-preparation__hint">
        Короткие тренировки по разделам ОРТ
      </p>
      <div className="ort-preparation__workspace">
        <ol className="ort-preparation__list" aria-label="Разделы ОРТ">
          {activities.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={item.id === selected?.id}
                aria-controls="ort-preparation-card"
                onClick={() => {
                  setSelectedId(item.id);
                }}
              >
                <span className="ort-preparation__number">
                  {item.completed ? (
                    <Check size={16} aria-hidden="true" />
                  ) : (
                    String(index + 1).padStart(2, '0')
                  )}
                </span>
                <span>
                  <strong>{item.name}</strong>
                  <small>
                    {item.completed
                      ? 'Выполнено · повторить'
                      : `${countLabel(item.questions.length, ['вопрос', 'вопроса', 'вопросов'])} · ${String(item.minutes)} мин`}
                  </small>
                </span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
        {selected ? (
          <article
            className="ort-preparation__card"
            id="ort-preparation-card"
            aria-label={`Выбрано: ${selected.name}`}
          >
            <span className="ort-preparation__play" aria-hidden="true">
              <Play size={24} strokeWidth={1.5} />
            </span>
            <h3>{selected.name}</h3>
            <p>Проверьте знания и разберите ответы в спокойном темпе.</p>
            <span className="ort-preparation__duration">
              <Clock3 size={15} aria-hidden="true" />
              {selected.minutes} мин ·{' '}
              {countLabel(selected.questions.length, [
                'вопрос',
                'вопроса',
                'вопросов',
              ])}
            </span>
            <Link
              to="/practice"
              search={{ item: selected.id }}
              className="ui-button ui-button-primary"
            >
              {selected.completed ? 'Повторить' : 'Начать'}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </article>
        ) : (
          <div className="ort-preparation__empty">
            <h3>Новые тренировки впереди</h3>
            <Link to="/ort">Перейти к пробному ОРТ</Link>
          </div>
        )}
      </div>
    </section>
  );
}
