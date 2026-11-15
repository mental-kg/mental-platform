import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { BookOpen } from 'lucide-react';
import { courseOptions, coursesOptions } from '@/entities/course-lesson';
import { Button, LoadingState } from '@/shared/ui';
import { errorMessage } from '@/shared/api';
import { courseDirections } from '../model/course-catalog';

const illustrations: Record<string, string> = {
  math: 'math_choice',
  analogies: 'verbal',
  reading: 'reading',
  grammar: 'grammar',
};

export function CourseLibrary() {
  const courses = useQuery(coursesOptions());
  if (courses.isPending) return <LoadingState text="Загружаем курсы…" />;
  if (courses.isError)
    return (
      <div className="courses-notice" role="alert">
        <p>{errorMessage(courses.error)}</p>
        <Button variant="outline" onClick={() => void courses.refetch()}>
          Повторить
        </Button>
      </div>
    );
  if (!courses.data.items.length) return <p>Курсы пока не опубликованы.</p>;
  return (
    <ul className="courses-grid courses-library">
      {courses.data.items.map((course) => {
        const direction = courseDirections.find(
          (item) => item.id === illustrations[course.subject],
        );
        return (
          <li className="courses-card" key={course.id}>
            <Link
              className="courses-card__link"
              to="/assignments"
              search={{ course: course.id }}
            >
              {direction && (
                <div className="courses-art">
                  <img src={direction.image} width="240" height="180" alt="" />
                </div>
              )}
              <div className="courses-card__body">
                <h2>{course.title}</h2>
                <p>
                  Разделов — {course.unitCount} · Занятий — {course.lessonCount}
                </p>
                {!course.published && <p>Курс дополняется</p>}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function CourseContents({ id }: { id: string }) {
  const course = useQuery(courseOptions(id));
  return (
    <div className="account-courses">
      <Link className="courses-back" to="/assignments">
        Все курсы
      </Link>
      {course.isPending ? (
        <LoadingState text="Загружаем содержание курса…" />
      ) : course.isError ? (
        <div className="courses-notice" role="alert">
          <p>{errorMessage(course.error)}</p>
          <Button variant="outline" onClick={() => void course.refetch()}>
            Повторить
          </Button>
        </div>
      ) : (
        <>
          <header className="courses-heading">
            <h1>{course.data.title}</h1>
            {!course.data.published && (
              <p>Курс дополняется. Открывайте доступные занятия.</p>
            )}
          </header>
          {[
            ...course.data.units,
            {
              id: 'final',
              title: 'Итоговая проверка',
              lessons: [course.data.final],
            },
          ].map((unit) => (
            <section className="course-detail__section" key={unit.id}>
              <h2>{unit.title}</h2>
              <ul className="course-detail__topic-list">
                {unit.lessons.map((lesson) => (
                  <li key={lesson.id}>
                    <BookOpen size={21} aria-hidden="true" />
                    <div>
                      <h3>
                        {lesson.ready || lesson.questionsAvailable > 0 ? (
                          <Link
                            to="/lessons/$lessonId"
                            params={{ lessonId: lesson.id }}
                          >
                            {lesson.title}
                          </Link>
                        ) : (
                          lesson.title
                        )}
                      </h3>
                      <p>
                        {lesson.ready || lesson.questionsAvailable > 0
                          ? `${String(lesson.minutes)} мин`
                          : 'Готовится'}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
