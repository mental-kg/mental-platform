import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  ArrowRight,
  BookOpen,
  Check,
  FolderOpen,
  GraduationCap,
  History,
  ListChecks,
  Share2,
  Target,
} from 'lucide-react';
import { bankTopicsOptions } from '@/entities/learning';
import { Button } from '@/shared/ui';
import { errorMessage } from '@/shared/api';
import { env } from '@/shared/config';
import {
  courseCategories,
  questionCountLabel,
  type CourseDirection,
} from '../model/course-catalog';
import { courseDetails } from '../model/course-details';
import './course-detail.css';
import { CourseStartDialog } from './course-start-dialog';

function topicCountLabel(count: number) {
  const plural = new Intl.PluralRules('ru').select(count);
  return `${String(count)} ${plural === 'one' ? 'тема' : plural === 'few' ? 'темы' : 'тем'}`;
}

export function CourseDetail({ direction }: { direction: CourseDirection }) {
  const hasPreview = env.coursePreview && direction.id === 'math_choice';
  const isSubject = direction.examKind === 'subject';
  const topics = useQuery(bankTopicsOptions(direction.id));
  const [expanded, setExpanded] = useState(false);
  const [startOpen, setStartOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState<
    'idle' | 'pending' | 'copied' | 'error'
  >('idle');
  const details = courseDetails[direction.id];
  const category =
    courseCategories.find((item) => item.id === direction.category)?.label ??
    'ОРТ';
  const questionCount = topics.data?.reduce(
    (sum, topic) => sum + topic.count,
    0,
  );
  async function copyLink() {
    setShareStatus('pending');
    try {
      const url = new URL('/assignments', window.location.origin);
      url.searchParams.set('section', direction.id);
      await navigator.clipboard.writeText(url.href);
      setShareStatus('copied');
    } catch {
      setShareStatus('error');
    }
  }
  return (
    <div className="course-detail">
      <div className="course-detail__main">
        <header className="course-detail__hero">
          <h1>{direction.title}</h1>
          <p className="course-detail__lead">{direction.description}</p>
          <ul
            className="course-detail__meta"
            aria-label="Сведения о направлении"
          >
            <li>
              <GraduationCap size={18} aria-hidden="true" />
              {category}
            </li>
            {topics.isSuccess && topics.data.length > 0 && (
              <>
                <li>
                  <BookOpen size={18} aria-hidden="true" />
                  {topicCountLabel(topics.data.length)}
                </li>
                <li>
                  <ListChecks size={18} aria-hidden="true" />
                  {questionCountLabel(questionCount ?? 0)}
                </li>
              </>
            )}
          </ul>
          <div className="course-detail__actions">
            {hasPreview && (
              <Button
                onClick={() => {
                  setStartOpen(true);
                }}
              >
                Начать обучение
              </Button>
            )}
            <button
              className="course-detail__share"
              type="button"
              aria-label="Скопировать ссылку на курс"
              disabled={shareStatus === 'pending'}
              onClick={() => void copyLink()}
            >
              {shareStatus === 'copied' ? (
                <Check size={21} aria-hidden="true" />
              ) : (
                <Share2 size={21} aria-hidden="true" />
              )}
            </button>
          </div>
          <p className="course-detail__share-status" role="status">
            {shareStatus === 'copied'
              ? 'Ссылка скопирована'
              : shareStatus === 'error'
                ? 'Не удалось скопировать ссылку. Скопируйте адрес из строки браузера.'
                : ''}
          </p>
        </header>
        <section
          className="course-detail__section"
          aria-labelledby="course-about-title"
        >
          <h2 id="course-about-title">О направлении</h2>
          <p className="course-detail__about">
            {details?.about ?? direction.description}
          </p>
          {details && (
            <>
              <p
                className="course-detail__about"
                id="course-about-more"
                hidden={!expanded}
              >
                {details.more}
              </p>
              <button
                className="course-detail__read-more"
                type="button"
                aria-expanded={expanded}
                aria-controls="course-about-more"
                onClick={() => {
                  setExpanded(!expanded);
                }}
              >
                {expanded ? 'Свернуть' : 'Читать дальше'}
              </button>
            </>
          )}
          <dl className="course-detail__facts">
            <div>
              <dt>
                <GraduationCap size={20} aria-hidden="true" />
                Предмет
              </dt>
              <dd>{category}</dd>
            </div>
            <div>
              <dt>
                <FolderOpen size={20} aria-hidden="true" />
                Направление
              </dt>
              <dd>{isSubject ? 'Предметный тест ОРТ' : 'Основной ОРТ'}</dd>
            </div>
            <div>
              <dt>
                <BookOpen size={20} aria-hidden="true" />
                Уроки
              </dt>
              <dd>
                {hasPreview
                  ? 'Доступен урок «Доли и проценты»'
                  : 'Готовятся к публикации'}
              </dd>
            </div>
            <div>
              <dt>
                <ListChecks size={20} aria-hidden="true" />
                Практика
              </dt>
              <dd>
                {isSubject
                  ? 'Предметный пробник пока не подключён'
                  : 'В пробниках ОРТ'}
              </dd>
            </div>
          </dl>
        </section>
        {details && (
          <section
            className="course-detail__section"
            aria-labelledby="course-skills-title"
          >
            <h2 id="course-skills-title">Что можно отработать</h2>
            <ul className="course-detail__skills">
              {details.skills.map((skill) => (
                <li key={skill}>
                  <span>
                    <Check size={14} strokeWidth={3} aria-hidden="true" />
                  </span>
                  {skill}
                </li>
              ))}
            </ul>
          </section>
        )}
        {hasPreview && (
          <section
            className="course-detail__section"
            aria-labelledby="course-demo-title"
          >
            <h2 id="course-demo-title">Уроки</h2>
            <button
              type="button"
              className="course-preview-lesson"
              onClick={() => {
                setStartOpen(true);
              }}
            >
              <BookOpen size={26} aria-hidden="true" />
              <span>
                <strong>Доли и проценты</strong>
                <small>3 объяснения · 5 вопросов · разбор ошибок</small>
              </span>
              <ArrowRight size={20} aria-hidden="true" />
            </button>
          </section>
        )}
        <section
          className="course-detail__section courses-topics"
          aria-labelledby="course-topics-title"
        >
          <div className="course-detail__section-heading">
            <h2 id="course-topics-title">Темы раздела</h2>
            {topics.isSuccess && topics.data.length > 0 && (
              <span>{topicCountLabel(topics.data.length)}</span>
            )}
          </div>
          {topics.isPending ? (
            <p className="course-detail__topic-status" role="status">
              Загружаем темы…
            </p>
          ) : topics.isError ? (
            <div className="courses-notice" role="alert">
              <p>{errorMessage(topics.error)}</p>
              <Button variant="outline" onClick={() => void topics.refetch()}>
                Повторить
              </Button>
            </div>
          ) : topics.data.length ? (
            <>
              <p className="course-detail__topic-status">
                {isSubject
                  ? 'Опубликованные темы банка заданий. Предметный пробник пока не подключён.'
                  : 'Опубликованные темы банка заданий. Практика доступна в пробниках.'}
              </p>
              <ul className="course-detail__topic-list">
                {topics.data.map((topic) => (
                  <li key={topic.topic}>
                    <BookOpen size={21} aria-hidden="true" />
                    <div>
                      <h3>{topic.topic}</h3>
                      <p>{questionCountLabel(topic.count)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="courses-empty">
              <BookOpen size={28} aria-hidden="true" />
              <h3>Темы пока не опубликованы</h3>
              <p>Можно начать подготовку с короткого или полного пробника.</p>
            </div>
          )}
        </section>
      </div>
      <aside
        className="course-detail__rail"
        aria-label="Подготовка по направлению"
      >
        <section
          className="course-detail__learning-card"
          aria-labelledby="course-learning-title"
        >
          <div className="courses-art">
            <img src={direction.image} width="240" height="180" alt="" />
          </div>
          <div className="course-detail__learning-body">
            <h2 id="course-learning-title">
              <GraduationCap size={22} aria-hidden="true" />
              Ваше обучение
            </h2>
            <p>
              {hasPreview
                ? 'Разберите доли и проценты на примерах, решите задания и закрепите сложные моменты.'
                : isSubject
                  ? 'Темы предметного банка опубликованы. Уроки и предметный пробник пока готовятся.'
                  : 'Уроки этого направления готовятся. Пока можно проверить свои знания в пробнике ОРТ.'}
            </p>
            <div className="course-detail__learning-status">
              <span>Прогресс обучения</span>
              <strong>Пока недоступен</strong>
            </div>
            {hasPreview ? (
              <Button
                onClick={() => {
                  setStartOpen(true);
                }}
              >
                Начать обучение
              </Button>
            ) : !isSubject ? (
              <Link to="/probniki" className="ui-button ui-button-primary">
                Перейти к пробникам
              </Link>
            ) : null}
          </div>
        </section>
        <section
          className="course-detail__preparation"
          aria-labelledby="course-preparation-title"
        >
          <h2 id="course-preparation-title">Ваша подготовка</h2>
          <p>Продолжайте с того, что уже знаете о своих результатах и целях.</p>
          <ul>
            <li>
              <History size={19} aria-hidden="true" />
              <span>Результаты пройденных пробников</span>
            </li>
            <li>
              <Target size={19} aria-hidden="true" />
              <span>Цель и предметы в профиле</span>
            </li>
            <li>
              <BookOpen size={19} aria-hidden="true" />
              <span>Разделы ОРТ и предметные темы</span>
            </li>
          </ul>
          <Link to="/progress" className="ui-button ui-button-outline">
            Открыть мой прогресс <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </aside>
      {hasPreview && (
        <CourseStartDialog open={startOpen} onOpenChange={setStartOpen} />
      )}
    </div>
  );
}
