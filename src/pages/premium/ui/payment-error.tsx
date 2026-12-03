import { useQueryClient } from '@tanstack/react-query';
import { sessionKey } from '@/entities/session';
import { ApiError } from '@/shared/api';
import { Button } from '@/shared/ui';

export function SignInAgain() {
  const client = useQueryClient();
  return (
    <Button
      variant="outline"
      onClick={() => {
        // Без сессии приложение откроет вход и вернёт на эту же страницу.
        client.setQueryData(sessionKey, null);
      }}
    >
      Войти снова
    </Button>
  );
}

export function PaymentError({
  error,
  message,
}: {
  error: unknown;
  message: string;
}) {
  return (
    <>
      <p role="alert">{message}</p>
      {error instanceof ApiError && error.status === 401 && <SignInAgain />}
    </>
  );
}
