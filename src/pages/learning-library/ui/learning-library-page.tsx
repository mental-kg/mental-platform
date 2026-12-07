import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { BookOpen } from 'lucide-react';
import { CharacterSceneView } from '@/entities/character-scene';
import {
  learnLibraryOptions,
  learnPathOptions,
  learnSubjectsOptions,
  unitClosed,
  type LearnSubject,
} from '@/entities/learning-path';
import { Button, ErrorState, LoadingState } from '@/shared/ui';
import './learning-library.css';

export function LearningLibraryPage({ subject }: { subject: LearnSubject }) {
  const subjects = useQuery(learnSubjectsOptions());
  const path = useQuery(learnPathOptions(subject));
  const library = useQuery(learnLibraryOptions(subject));
  const error = path.error ?? library.error;
  return (
    <div className="learn-content-page learn-library">
      <h1>Библиотека</h1>
      <nav aria-label="Предметы библиотеки">
        {(subjects.data?.items ?? (path.data ? [path.data.subject] : [])).map(
          (item) => (
            <Link
              key={item.slug}
              to="/library/$subject"
              params={{ subject: item.slug }}
              aria-current={subject === item.slug ? 'page' : undefined}
            >
              {item.title}
            </Link>
          ),
        )}
      </nav>
      {Boolean(error) && (
        <ErrorState
          error={error}
          onRetry={() => {
            void path.refetch();
            void library.refetch();
          }}
        />
      )}
      {!error && (path.isPending || library.isPending) && (
        <LoadingState text="Загружаем библиотеку…" />
      )}
      {library.data &&
        path.data?.sections.map((section) => (
          <section key={section.slug}>
            <h2>
              {section.label} · {section.title}
            </h2>
            {section.units.some((unit) =>
              library.data.units.some(
                (entry) => entry.slug === unit.slug && !entry.theory.length,
              ),
            ) && (
              <p>
                {section.units.some((unit) =>
                  library.data.units.some(
                    (entry) => entry.slug === unit.slug && entry.theory.length > 0,
                  ),
                )
                  ? 'Не для всех тем есть конспект.'
                  : 'Конспекты по этому разделу пока готовятся.'}
              </p>
            )}
            <div className="learn-library-grid">
              {section.units.map((unit) => {
                const resource = library.data.units.find(
                  (entry) => entry.slug === unit.slug,
                );
                if (!resource) return null;
                return (
                  <article className="learn-content-card" key={unit.slug}>
                    {path.data.subject.character.isActive && (
                      <CharacterSceneView
                        subject={subject}
                        sceneKey={unit.animationKey}
                        locked={!unitClosed(unit.state)}
                      />
                    )}
                    <h3>{resource.title}</h3>
                    {resource.theory.length > 0 && (
                      <Button asChild variant="outline">
                        <Link
                          to="/path/units/$slug/theory"
                          params={{ slug: unit.slug }}
                          search={{ mode: 'read' }}
                        >
                          <BookOpen size={16} aria-hidden="true" /> Открыть
                          теорию
                        </Link>
                      </Button>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      {path.isSuccess && path.data.sections.length === 0 && (
        <p>Материалы по этому предмету ещё готовятся.</p>
      )}
    </div>
  );
}
