import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { ApiError } from '@/shared/api';
import { signIn, type Session } from '@/entities/session';
import { SignInForm } from './sign-in-form';

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
  Link: ({ to, children }: { to: string; children: ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));
vi.mock('@/entities/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/entities/session')>()),
  signIn: vi.fn(),
}));
const profile: Session = {
  name: 'Ученик',
  phone: null,
  email: 's***@example.com',
  grade: 11,
  goal: null,
  subjects: ['math'],
  account_status: 'active',
  role: 'student',
  study_access: true,
};

afterEach(() => vi.clearAllMocks());

function renderForm() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const result = render(
    <QueryClientProvider client={client}>
      <SignInForm returnTo="/progress" />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByRole('textbox', { name: 'Номер телефона' }), {
    target: { value: '+996706916165' },
  });
  fireEvent.change(screen.getByLabelText('Пароль', { exact: true }), {
    target: { value: 'example-password' },
  });
  const form = screen.getByRole('button', { name: 'Войти' }).closest('form');
  if (!form) throw new Error('Missing sign-in form');
  return { ...result, form, client };
}

describe('sign-in feedback', () => {
  it.each([
    [new ApiError('http', 401), 'Проверьте номер телефона и пароль.'],
    [
      new ApiError('http', 429),
      'Слишком много попыток. Дождитесь окончания паузы и повторите вход.',
    ],
    [
      new ApiError('network'),
      'Нет соединения с сервером. Проверьте подключение и повторите.',
    ],
    [new ApiError('timeout'), 'Сервер не ответил вовремя. Попробуйте ещё раз.'],
  ])(
    'keeps the phone and clears the password on %s',
    async (error, message) => {
      vi.mocked(signIn).mockRejectedValueOnce(error);
      const { form } = renderForm();
      fireEvent.submit(form);
      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(
        screen.getByRole('textbox', { name: 'Номер телефона' }),
      ).toHaveValue('+996 (706) 91-61-65');
      expect(screen.getByLabelText('Пароль', { exact: true })).toHaveValue('');
      expect(navigate).not.toHaveBeenCalled();
    },
  );

  it('prevents double submit and replaces cached data only after confirmation', async () => {
    let confirm: ((session: Session) => void) | undefined;
    vi.mocked(signIn).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          confirm = resolve;
        }),
    );
    const { form, client } = renderForm();
    client.setQueryData(['learning'], { previousAccount: true });
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(signIn).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Входим…' })).toBeDisabled();
    confirm?.(profile);
    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith({
        href: '/progress',
        replace: true,
      });
    });
    expect(client.getQueryData(['learning'])).toBeUndefined();
    expect(client.getQueryData(['session'])).toEqual(profile);
  });

  it('cancels a pending login when the form is left', () => {
    let signal: AbortSignal | undefined;
    vi.mocked(signIn).mockImplementationOnce((_credentials, requestSignal) => {
      signal = requestSignal;
      return new Promise(() => undefined);
    });
    const { form, unmount } = renderForm();
    fireEvent.submit(form);
    unmount();
    expect(signal?.aborted).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });
  it('switches to email and validates it before submission', async () => {
    const { form } = renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'По почте' }));
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Электронная почта' }),
      { target: { value: 'почта@example.com' } },
    );
    fireEvent.submit(form);
    expect(
      await screen.findByText('Введите адрес почты латиницей.'),
    ).toBeVisible();
    expect(signIn).not.toHaveBeenCalled();
    vi.mocked(signIn).mockResolvedValueOnce(profile);
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Электронная почта' }),
      { target: { value: ' Student@Example.com ' } },
    );
    fireEvent.submit(form);
    await waitFor(() => {
      expect(signIn).toHaveBeenCalledWith(
        { email: 'student@example.com', password: 'example-password' },
        expect.any(AbortSignal),
        undefined,
      );
    });
  });
  it('prevents another request throughout Retry-After', async () => {
    vi.mocked(signIn).mockRejectedValueOnce(
      new ApiError('http', 429, 'rate_limited', 60),
    );
    const { form } = renderForm();
    fireEvent.submit(form);
    expect(
      await screen.findByRole('button', { name: /Повторить через/ }),
    ).toBeDisabled();
    fireEvent.submit(form);
    expect(signIn).toHaveBeenCalledTimes(1);
  });
});
