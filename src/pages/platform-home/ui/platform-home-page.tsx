import { PlatformTopbar } from './platform-topbar';
import { PlatformSidebar } from './platform-sidebar';
import { PlatformToday } from './platform-today';
import { Button } from '@/shared/ui';
import { SignOutButton } from '@/features/authentication';
import { useLearning } from '@/entities/learning';
import { errorMessage } from '@/shared/api';
import {
  PlatformHomework,
  PlatformAssignments,
  PlatformPractice,
} from './platform-learning-pages';
import { PlatformProgressPage } from './platform-progress-page';
import { PlatformProfilePage } from './platform-profile-page';
import './platform-workspace.css';
import './platform-home-shell.css';

export type PlatformView =
  | 'dashboard'
  | 'homework'
  | 'assignments'
  | 'practice'
  | 'progress'
  | 'settings';

const sectionNames: Record<PlatformView, string> = {
  dashboard: 'Главная',
  homework: 'Домашка',
  assignments: 'Тесты и темы',
  progress: 'Мой прогресс',
  settings: 'Настройки',
  practice: 'Практика',
};

export function PlatformHomePage({
  view = 'dashboard',
  initialItemId,
}: {
  view?: PlatformView;
  initialItemId?: string;
}) {
  const learning = useLearning();
  const data = learning.data;

  return (
    <div
      className={`platform-landing${view === 'dashboard' ? ' platform-home-scope' : ''}`}
    >
      <PlatformSidebar home={view === 'dashboard'} />
      <div className="platform-frame">
        <PlatformTopbar
          data={data}
          title={sectionNames[view]}
          home={view === 'dashboard'}
        />
        <main
          id="platform-main"
          className="platform-landing__main"
          aria-label={sectionNames[view]}
        >
          {!data && learning.isPending && (
            <div className="platform-workspace__state" role="status">
              Загружаем твою подготовку…
            </div>
          )}
          {!data && learning.isError && (
            <div className="platform-workspace__state" role="alert">
              <h1>Не удалось загрузить платформу</h1>
              <p>{errorMessage(learning.error)}</p>
              <Button
                onClick={() => {
                  void learning.refetch();
                }}
              >
                Попробовать снова
              </Button>
              <SignOutButton />
            </div>
          )}
          {data && view === 'dashboard' && <PlatformToday data={data} />}
          {data && view === 'homework' && (
            <PlatformHomework
              key={initialItemId ?? 'list'}
              {...(initialItemId ? { initialItemId } : {})}
            />
          )}
          {data && view === 'assignments' && (
            <PlatformAssignments
              key={initialItemId ?? 'list'}
              {...(initialItemId ? { initialItemId } : {})}
            />
          )}
          {data && view === 'practice' && (
            <PlatformPractice
              key={initialItemId ?? 'list'}
              {...(initialItemId ? { initialItemId } : {})}
            />
          )}
          {data && view === 'progress' && <PlatformProgressPage />}
          {data && view === 'settings' && <PlatformProfilePage />}
        </main>
      </div>
    </div>
  );
}
