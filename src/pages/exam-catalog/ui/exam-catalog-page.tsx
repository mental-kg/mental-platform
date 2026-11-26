import { Link } from '@tanstack/react-router';
import { ArrowRight, Clock3 } from 'lucide-react';
import ortImage from './images/ort.jpg';
import ortWebp from './images/ort.webp';
import mathImage from './images/math.jpg';
import kyrgyzImage from './images/kyrgyz.jpg';
import russianImage from './images/russian.jpg';
import chemistryImage from './images/chemistry.jpg';
import biologyImage from './images/biology.jpg';
import englishImage from './images/english.jpg';

const exams = [
  {
    id: 'ort',
    title: 'Основной ОРТ',
    image: ortImage,
    meta: '150 заданий · 5 разделов',
    available: true,
  },
  {
    id: 'math',
    title: 'Математика ОРТ',
    image: mathImage,
    meta: '30 заданий · 30 минут',
    available: false,
  },
  {
    id: 'kyrgyz',
    title: 'Кыргызский ОРТ',
    image: kyrgyzImage,
    meta: 'Готовится',
    available: false,
  },
  {
    id: 'russian',
    title: 'Русский ОРТ',
    image: russianImage,
    meta: 'Готовится',
    available: false,
  },
  {
    id: 'chemistry',
    title: 'Химия',
    image: chemistryImage,
    meta: 'Готовится',
    available: false,
  },
  {
    id: 'biology',
    title: 'Биология',
    image: biologyImage,
    meta: 'Готовится',
    available: false,
  },
  {
    id: 'english',
    title: 'Английский язык',
    image: englishImage,
    meta: 'Готовится',
    available: false,
  },
] as const;

export function ExamCatalogPage() {
  return (
    <div className="exam-catalog">
      <header className="exam-catalog-heading">
        <h1>Пробные экзамены</h1>
        <p>
          Проверьте свои знания перед ОРТ. Выберите пробник, пройдите задания и
          узнайте, над чем ещё стоит поработать.
        </p>
        <p className="exam-catalog-access">
          Бесплатно, без подписки на платформу mental.
        </p>
      </header>
      <div className="exam-catalog-grid">
        {exams.map((exam) => {
          const content = (
            <>
              {exam.id === 'ort' ? (
                <picture>
                  <source srcSet={ortWebp} type="image/webp" />
                  <img src={exam.image} alt="" />
                </picture>
              ) : (
                <img src={exam.image} alt="" loading="lazy" />
              )}
              <span className="exam-catalog-content">
                <span className="exam-catalog-topline">
                  {exam.available ? 'Доступен' : 'Скоро'}
                </span>
                <strong>{exam.title}</strong>
                <span className="exam-catalog-meta">
                  {exam.available && <Clock3 size={14} aria-hidden="true" />}
                  {exam.meta}
                  <ArrowRight size={18} aria-hidden="true" />
                </span>
              </span>
            </>
          );
          return exam.id === 'ort' ? (
            <Link key={exam.id} to="/ort" className="exam-catalog-card">
              {content}
            </Link>
          ) : (
            <Link
              key={exam.id}
              to="/exams/$examId"
              params={{ examId: exam.id }}
              className="exam-catalog-card"
            >
              {content}
            </Link>
          );
        })}
      </div>
      <section
        className="exam-catalog-platform"
        aria-labelledby="platform-title"
      >
        <div>
          <h2 id="platform-title">Готовиться дальше — на платформе</h2>
          <p>
            Пробники открыты для всех. Обучение по подписке проходит отдельно,
            на платформе mental.
          </p>
        </div>
        <a
          className="ui-button ui-button-primary exam-catalog-subscription"
          href="https://www.mental.kg/ru#pricing"
          target="_blank"
          rel="noopener noreferrer"
        >
          Узнать о подписке <ArrowRight size={18} aria-hidden="true" />
        </a>
      </section>
    </div>
  );
}
export function UpcomingExamPage({ examId }: { examId: string }) {
  const exam = exams.find((item) => item.id === examId && !item.available);
  if (!exam)
    return (
      <div className="exam-catalog">
        <h1>Экзамен не найден</h1>
        <Link to="/ort">К каталогу пробников</Link>
      </div>
    );
  return (
    <div className="exam-preview">
      <img src={exam.image} alt="" />
      <div>
        <span>Скоро</span>
        <h1>{exam.title}</h1>
        <p>
          Задания для этого пробника ещё готовятся. Выберите доступный экзамен в
          каталоге.
        </p>
        <Link to="/ort" className="ui-button ui-button-primary">
          Все пробные экзамены <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
