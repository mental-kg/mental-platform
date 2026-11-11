import { useQuery } from '@tanstack/react-query';
import { accountPreviewOptions } from '@/entities/account-preview';
import { sessionOptions } from '@/entities/session';
import { ErrorState, LoadingState } from '@/shared/ui';
import { PreviewProgressPage } from './preview-progress';
import './account-preview.css';
export function AccountPreviewPage() {
  const query = useQuery(accountPreviewOptions());
  const session = useQuery(sessionOptions());
  if (query.isPending) return <LoadingState text="Загружаем личный кабинет…" />;
  if (query.isError)
    return (
      <ErrorState
        title="Не удалось открыть личный кабинет"
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  if (session.isPending || session.data === null)
    return <LoadingState text="Проверяем аккаунт…" />;
  if (session.isError)
    return (
      <ErrorState
        title="Не удалось загрузить аккаунт"
        error={session.error}
        onRetry={() => void session.refetch()}
      />
    );
  const data = query.data;
  return (
    <div className="account-preview">
      <p className="ap-demo-note">
        Имя и класс — из вашего аккаунта. Учебные показатели — демонстрационные
        данные.
      </p>
      <PreviewProgressPage data={data} session={session.data} />
    </div>
  );
}
