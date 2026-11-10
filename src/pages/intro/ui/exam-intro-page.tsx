import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import {
  ArrowRight,
  Clock3,
  ListChecks,
  ShieldCheck,
  BookOpen,
} from 'lucide-react';
import { examOptions } from '@/entities/exam';
import { activeAttemptOptions } from '@/entities/exam-attempt';
import { StartExam } from '@/features/take-exam';
import {
  Badge,
  Button,
  CourseCard,
  ErrorState,
  LoadingState,
  MathExpression,
} from '@/shared/ui';
export function ExamIntroPage() {
  const exam = useQuery(examOptions());
  const active = useQuery(activeAttemptOptions());
  const navigate = useNavigate();
  if (exam.isPending) return <LoadingState />;
  if (exam.isError)
    return (
      <ErrorState
        error={exam.error}
        onRetry={() => {
          void exam.refetch();
        }}
      />
    );
  return (
    <div className="intro-page">
      <div className="breadcrumb">
        <BookOpen size={17} aria-hidden="true" />
        Экзамены<span>/</span>ОРТ
      </div>
      <header className="intro-heading">
        <h1>
          Большой путь начинается
          <br className="desktop-break" /> с первой попытки.
        </h1>
        <p>
          Познакомьтесь с форматом ОРТ. Решайте в своём темпе,
          <br className="desktop-break" /> замечайте сложные темы и готовьтесь
          увереннее.
        </p>
      </header>
      <CourseCard
        className="featured-course"
        title="Математика ОРТ"
        description="Сравнивай величины, находи закономерности и узнай, какие темы стоит повторить."
        preview={
          <MathExpression value={'\\frac{3}{5} < 0{,}62'} format="latex" />
        }
        meta={
          <>
            <span>
              <ListChecks size={17} aria-hidden="true" />
              30 заданий
            </span>
            <span>
              <Clock3 size={17} aria-hidden="true" />
              30 минут
            </span>
            <Badge tone="success">Бесплатно</Badge>
          </>
        }
        action={
          <Button asChild>
            <Link to="/exam/math">
              Открыть пробник
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </Button>
        }
      />
      <div className="intro-layout">
        <section className="exam-overview">
          <div className="overview-title">
            <h2>{exam.data.title}</h2>
            <span className="free-label">Бесплатно</span>
          </div>
          <p className="description">{exam.data.description}</p>
          <div className="exam-facts">
            <span>
              <Clock3 size={20} aria-hidden="true" />
              <strong>
                {Math.round(exam.data.durationSeconds / 60)} минут
              </strong>
              <small>на всю попытку</small>
            </span>
            <span>
              <ListChecks size={20} aria-hidden="true" />
              <strong>{exam.data.questionCount} вопросов</strong>
              <small>с одним ответом</small>
            </span>
            <span>
              <ShieldCheck size={20} aria-hidden="true" />
              <strong>Без регистрации</strong>
              <small>можно начать сейчас</small>
            </span>
          </div>
          <h3>Что внутри</h3>
          <ol className="section-list">
            {exam.data.sections.map((section, index) => (
              <li key={section.id}>
                <span className="section-index">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span>{section.title}</span>
                <span className="muted-text">
                  {section.questionCount} вопроса
                </span>
              </li>
            ))}
          </ol>
          {exam.data.demo && (
            <p className="demo-note">
              Учебная демонстрация: короткий набор заданий для проверки
              платформы. Это не полный пробник и не официальный результат ОРТ.
            </p>
          )}
        </section>
        <aside className="start-panel">
          <h2>Подготовьтесь к старту</h2>
          <ul>
            <li>Выделите время без отвлечений.</li>
            <li>Держите рядом бумагу и ручку.</li>
            <li>Ответы сохраняются автоматически.</li>
          </ul>
          <p className="start-note">
            При сбое сети продолжайте решать. Не закрывайте вкладку, пока ответы
            не отправлены.
          </p>
          {active.isPending ? (
            <LoadingState text="Проверяем незавершённую попытку…" />
          ) : active.isError ? (
            <ErrorState
              error={active.error}
              onRetry={() => {
                void active.refetch();
              }}
            />
          ) : active.data.attemptId ? (
            <div className="resume-block">
              <p>У вас есть незавершённая попытка.</p>
              <Button asChild className="w-full">
                <Link
                  to="/exam/ort/$attemptId"
                  params={{ attemptId: active.data.attemptId }}
                >
                  Продолжить экзамен
                  <ArrowRight size={18} />
                </Link>
              </Button>
            </div>
          ) : (
            <StartExam
              onStarted={(attemptId) => {
                void navigate({
                  to: '/exam/ort/$attemptId',
                  params: { attemptId },
                });
              }}
            />
          )}
          <p className="privacy-note">
            Попытка связана с этим браузером.
            <br />
            Не очищайте его данные до завершения.
          </p>
        </aside>
      </div>
      <footer className="intro-footer">
        <span>Ошибаться — часть обучения.</span>
        <span>Каждый ответ помогает понять, что повторить.</span>
      </footer>
    </div>
  );
}
