import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StudyPlanPage } from './study-plan-page';

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@tanstack/react-router')>();
  return { ...actual, useNavigate: () => vi.fn() };
});

afterEach(() => vi.unstubAllGlobals());

it('starts the API lesson and persists completion only when learning begins', async () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  const profile = {
    name: 'Алина',
    phone: '+996******001',
    email: null,
    grade: 11,
    goal: null,
    subjects: [],
    role: 'student',
    account_status: 'active',
    study_access: true,
  };
  const plan = {
    revision: 1,
    today: '2026-11-15',
    units: [{ id: 'reading', title: 'Чтение', subject: 'Чтение' }],
    tasks: [
      {
        id: 'actual-lesson',
        title: 'Первый урок из API',
        unitId: 'reading',
        subject: 'Чтение',
        kind: 'theory',
        minutes: 5,
        due: '2026-11-15',
        status: 'new',
        body: 'Реальное содержание урока',
        theory: [],
        questions: [],
      },
    ],
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(Response.json(url.endsWith('/me') ? profile : plan)),
    ),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <StudyPlanPage firstVisit view="path" mission="all" />
    </QueryClientProvider>,
  );
  const entry = await screen.findByRole('button', { name: 'Читать теорию' });
  expect(screen.getByText('НАЧНИ ЗДЕСЬ')).toBeInTheDocument();
  fireEvent.click(entry);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Закрыть окно' }));
  expect(screen.getByText('НАЧНИ ЗДЕСЬ')).toBeInTheDocument();
  fireEvent.click(entry);
  fireEvent.click(screen.getByRole('button', { name: 'Начать изучение' }));
  expect(screen.getByText('Реальное содержание урока')).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.queryByText('НАЧНИ ЗДЕСЬ')).not.toBeInTheDocument(),
  );
  view.unmount();
  render(
    <QueryClientProvider client={client}>
      <StudyPlanPage firstVisit view="path" mission="all" />
    </QueryClientProvider>,
  );
  await screen.findByRole('button', { name: 'Читать теорию' });
  expect(screen.queryByText('НАЧНИ ЗДЕСЬ')).not.toBeInTheDocument();
  client.clear();
});
