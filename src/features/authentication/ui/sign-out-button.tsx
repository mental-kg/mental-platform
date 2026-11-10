import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { LogOut } from 'lucide-react';
import { sessionKey, signOut } from '@/entities/session';
import { errorMessage } from '@/shared/api';
import { Alert, Button } from '@/shared/ui';

export function SignOutButton() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const pending = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function handleSignOut() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError(null);
    try {
      await signOut(controller.signal);
      await client.cancelQueries();
      client.clear();
      client.setQueryData(sessionKey, null);
      await navigate({ to: '/login', replace: true });
    } catch (cause) {
      if (!controller.signal.aborted) setError(errorMessage(cause));
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <div>
      <Button
        variant="ghost"
        loading={busy}
        loadingLabel="Выходим…"
        onClick={() => void handleSignOut()}
      >
        <LogOut size={18} aria-hidden="true" /> Выйти
      </Button>
      {error && (
        <Alert variant="error" title="Не удалось выйти" role="alert">
          {error}
        </Alert>
      )}
    </div>
  );
}
