import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { accountPreviewOptions } from '@/entities/account-preview';
import { env } from '@/shared/config';
import { ErrorState, LoadingState } from '@/shared/ui';
import { PreviewProgressPage } from './preview-progress';
import { PreviewProfilePage } from './preview-profile';
import { PreviewSettingsPage } from './preview-settings';
import { PreviewSavedPage } from './preview-saved';
import { PreviewRankingPage } from './preview-ranking';
import './account-preview.css';
type View = 'progress' | 'profile' | 'settings' | 'saved' | 'ranking';
export function AccountPreviewPage({ view }: { view: View }) {
  const query = useQuery(accountPreviewOptions());
  if (!env.accountPreview)
    return (
      <section className="account-preview">
        <h1>{view === 'saved' ? 'Сохранённые' : 'Рейтинг'}</h1>
        <div className="ap-unavailable">
          <h2>Раздел готовится</h2>
          <p>Пока можно продолжить подготовку в курсах.</p>
          <Link to="/assignments" className="ui-button ui-button-primary">
            Открыть курсы
          </Link>
        </div>
      </section>
    );
  if (query.isPending) return <LoadingState text="Загружаем личный кабинет…" />;
  if (query.isError)
    return (
      <ErrorState
        title="Не удалось открыть личный кабинет"
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  const data = query.data;
  return (
    <div className="account-preview">
      {view === 'progress' && <PreviewProgressPage data={data} />}
      {view === 'profile' && <PreviewProfilePage data={data} />}
      {view === 'settings' && <PreviewSettingsPage data={data} />}
      {view === 'saved' && <PreviewSavedPage data={data} />}
      {view === 'ranking' && <PreviewRankingPage data={data} />}
      <p className="ap-demo-note">
        Демонстрационные данные · изменения сохраняются только в этом браузере
      </p>
    </div>
  );
}
