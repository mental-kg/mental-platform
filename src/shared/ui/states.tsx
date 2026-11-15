import { useContext, type ReactNode } from 'react';
import { AlertCircle, LoaderCircle } from 'lucide-react';
import { errorMessage } from '@/shared/api';
import { Button } from './button';
import { ErrorRecoveryContext } from './error-recovery';
export function LoadingState({
  text = 'Загружаем экзамен…',
}: {
  text?: string;
}) {
  return (
    <div role="status" className="state-panel">
      <LoaderCircle className="loading-icon" aria-hidden="true" />
      <p>{text}</p>
    </div>
  );
}
export function ErrorState({
  title = 'Не удалось загрузить данные',
  error,
  onRetry,
  recovery,
}: {
  title?: string;
  error: unknown;
  onRetry?: () => void;
  recovery?: ReactNode;
}) {
  const resolved = useContext(ErrorRecoveryContext)(error);
  if (resolved) return resolved;
  return (
    <div role="alert" className="state-panel">
      <AlertCircle aria-hidden="true" />
      <h1>{title}</h1>
      <p>{typeof error === 'string' ? error : errorMessage(error)}</p>
      {onRetry && <Button onClick={onRetry}>Повторить</Button>}
      {recovery}
    </div>
  );
}
