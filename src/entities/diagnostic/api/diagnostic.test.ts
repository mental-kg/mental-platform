import { afterEach, describe, expect, it, vi } from 'vitest';
import { diagnosticApi } from './diagnostic';
const id = '4b554954-e06b-441f-b0a7-b11368419643';
const operation = '4420fd5d-3a07-442c-a9d9-552ebdcd5818';
const snapshot = {
  id,
  exam_id: 'ma-ort-short-demo-ru-2026',
  variant: 'short',
  status: 'in_progress',
  revision: 1,
  server_now: '2026-11-10T12:00:00Z',
  current_section_id: 'math_compare',
  sections: [
    {
      id: 'math_compare',
      status: 'active',
      deadline_at: '2026-11-10T12:02:00Z',
      answered_count: 0,
      can_complete_early: false,
    },
  ],
  answers: {},
  navigation: null,
};
const signal = () => new AbortController().signal;
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});
describe('updated diagnostic API contract', () => {
  it('starts an account attempt without guest identity or duplicate profile', async () => {
    localStorage.setItem('mental-guest-id', operation);
    const fetch = vi.fn().mockResolvedValue(Response.json(snapshot));
    vi.stubGlobal('fetch', fetch);
    await diagnosticApi.start('short', undefined, operation, signal());
    const init = fetch.mock.calls[0]?.[1] as RequestInit;
    expect(init.body).toBe(
      JSON.stringify({ variant: 'short', locale: 'ru-KG' }),
    );
    expect(new Headers(init.headers).has('X-Guest-Id')).toBe(false);
    expect(init.credentials).toBe('include');
  });
  it('accepts null navigation and nullable historical variant', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ ...snapshot, variant: null })),
    );
    await expect(diagnosticApi.snapshot(id, signal())).resolves.toMatchObject({
      variant: null,
      navigation: { question_id: null, sequence: 0 },
    });
  });
  it('accepts nullable reading fields for standalone and paired texts', async () => {
    const passages = [
      {
        id: 'single',
        title: 'Текст',
        kind: 'standalone',
        paragraphs: ['Абзац'],
        text_a: null,
        text_b: null,
      },
      {
        id: 'paired',
        title: 'Два текста',
        kind: 'paired_views',
        paragraphs: null,
        text_a: { title: 'А', paragraphs: ['Первый'] },
        text_b: { title: 'Б', paragraphs: ['Второй'] },
      },
    ];
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ section_id: 'reading', questions: [], passages }),
        ),
    );
    await expect(
      diagnosticApi.questions(id, 'reading', signal()),
    ).resolves.toMatchObject({ passages });
  });
  it('rejects an answer receipt for another attempt and retains matching ACK semantics', async () => {
    const answer = { option_id: 'А', sequence: 1 } as const;
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({
            attempt_id: operation,
            question_id: 'q1',
            accepted: answer,
          }),
        )
        .mockResolvedValueOnce(
          Response.json({
            attempt_id: id,
            question_id: 'q1',
            accepted: answer,
          }),
        ),
    );
    await expect(
      diagnosticApi.saveAnswer(id, 'q1', answer, signal()),
    ).rejects.toMatchObject({ kind: 'invalid' });
    await expect(
      diagnosticApi.saveAnswer(id, 'q1', answer, signal()),
    ).resolves.toEqual(answer);
  });
  it('validates the new completion envelopes without accepting another attempt', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({ operation_id: operation, attempt: snapshot }),
        )
        .mockResolvedValueOnce(
          Response.json({
            operation_id: operation,
            attempt_id: operation,
            status: 'completed',
            result_version: 1,
          }),
        )
        .mockResolvedValueOnce(
          Response.json({
            operation_id: operation,
            attempt_id: id,
            status: 'completed',
            result_version: 1,
          }),
        ),
    );
    await expect(
      diagnosticApi.completeSection(
        id,
        'math_compare',
        operation,
        {},
        signal(),
      ),
    ).resolves.toHaveProperty('attempt.id', id);
    await expect(
      diagnosticApi.finish(id, operation, {}, signal()),
    ).rejects.toMatchObject({ kind: 'invalid' });
    await expect(
      diagnosticApi.finish(id, operation, {}, signal()),
    ).resolves.toEqual({ attempt_id: id, status: 'completed' });
  });
});
