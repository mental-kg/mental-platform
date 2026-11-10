import { env } from '@/shared/config';
import { AccountPlatformPage } from './account-platform-page';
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

import type { PlatformView } from '../model/view';

export function PlatformHomePage({
  view = 'dashboard',
  initialItemId,
  section,
}: {
  view?: PlatformView;
  initialItemId?: string;
  section?: string;
}) {
  const learning = useLearning();
  if (!env.learningDemo)
    return (
      <AccountPlatformPage view={view} {...(section ? { section } : {})} />
    );
  const data = learning.data;

  return (
    <>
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
    </>
  );
}
