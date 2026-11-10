import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSession, signIn, signOut, updateProfile } from './session';

afterEach(() => vi.unstubAllGlobals());
const account = {
  account_status: 'active',
  study_access: true,
  role: 'student',
} as const;
const profile = {
  ...account,
  name: 'Ученик',
  phone: '+996******165',
  email: null,
  grade: 11,
  goal: null,
  subjects: ['math'],
};
const signal = () => new AbortController().signal;

describe('cookie authentication', () => {
  it('posts credentials and verifies the cookie with /me before succeeding', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(Response.json(account))
      .mockResolvedValueOnce(Response.json(profile));
    vi.stubGlobal('fetch', fetch);
    await expect(
      signIn({ phone: '+996706916165', password: 'example' }, signal()),
    ).resolves.toEqual(profile);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0]?.[0]).toMatch(/\/auth\/login$/);
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({
      credentials: 'include',
      method: 'POST',
      cache: 'no-store',
      body: JSON.stringify({ phone: '+996706916165', password: 'example' }),
    });
    expect(fetch.mock.calls[0]?.[1]?.headers).not.toHaveProperty(
      'X-Requested-With',
    );
    expect(fetch.mock.calls[1]?.[0]).toMatch(/\/me$/);
  });
  it('does not claim login when the session cookie was not accepted', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json(account))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    vi.stubGlobal('fetch', fetch);
    await expect(
      signIn({ phone: '+996706916165', password: 'example' }, signal()),
    ).rejects.toMatchObject({ status: 401 });
  });
  it('distinguishes an anonymous session from an unavailable server', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 401 }))
        .mockResolvedValueOnce(new Response(null, { status: 503 })),
    );
    await expect(getSession(signal())).resolves.toBeNull();
    await expect(getSession(signal())).rejects.toMatchObject({ status: 503 });
  });
  it.each([401, 403, 422, 429, 500])(
    'never authenticates after login HTTP %s',
    async (status) => {
      const fetch = vi.fn().mockResolvedValue(new Response(null, { status }));
      vi.stubGlobal('fetch', fetch);
      await expect(
        signIn({ phone: '+996706916165', password: 'example' }, signal()),
      ).rejects.toMatchObject({ status });
      expect(fetch).toHaveBeenCalledTimes(1);
    },
  );
  it('rejects malformed successful session data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(null)));
    await expect(getSession(signal())).rejects.toMatchObject({
      kind: 'invalid',
    });
  });
  it('accepts an empty 204 logout and an already expired session', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 204 }))
        .mockResolvedValueOnce(new Response(null, { status: 401 })),
    );
    await expect(signOut(signal())).resolves.toBeUndefined();
    await expect(signOut(signal())).resolves.toBeUndefined();
  });
  it('does not claim logout when the server is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    await expect(signOut(signal())).rejects.toMatchObject({ kind: 'network' });
  });
  it('normalizes email, sends exactly one identity and preserves the guest header on login', async () => {
    const guestId = '4c030a38-bb76-4e2d-827a-a6d4b79789de';
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(Response.json(account))
      .mockResolvedValueOnce(
        Response.json({ ...profile, phone: null, email: 's***@example.com' }),
      );
    vi.stubGlobal('fetch', fetch);
    await signIn(
      { email: ' Student@Example.com ', password: 'example' },
      signal(),
      guestId,
    );
    expect(fetch.mock.calls[0]?.[1]?.body).toBe(
      JSON.stringify({ email: 'student@example.com', password: 'example' }),
    );
    expect(fetch.mock.calls[0]?.[1]?.headers).toMatchObject({
      'X-Guest-Id': guestId,
    });
    expect(fetch.mock.calls[1]?.[1]?.headers).not.toHaveProperty('X-Guest-Id');
  });
  it('rejects ambiguous identity fields before sending a request', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    await expect(
      signIn(
        {
          email: 'student@example.com',
          phone: '+996706916165',
          password: 'example',
        },
        signal(),
      ),
    ).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });
  it('keeps the server access restriction after a valid login', async () => {
    const restricted = {
      ...profile,
      account_status: 'pending_parent_consent',
      study_access: false,
    };
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({
            ...account,
            account_status: 'pending_parent_consent',
            study_access: false,
          }),
        )
        .mockResolvedValueOnce(Response.json(restricted)),
    );
    await expect(
      signIn({ phone: '+996706916165', password: 'example' }, signal()),
    ).resolves.toMatchObject({
      study_access: false,
      account_status: 'pending_parent_consent',
    });
  });
  it('rejects a formerly accepted arbitrary login object', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ ok: true }));
    vi.stubGlobal('fetch', fetch);
    await expect(
      signIn({ phone: '+996706916165', password: 'example' }, signal()),
    ).rejects.toMatchObject({ kind: 'invalid' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('server profile editing', () => {
  it('sends only supported changed fields and uses the server profile response', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(Response.json({ ...profile, name: 'Имя с сервера' }));
    vi.stubGlobal('fetch', fetch);
    await expect(
      updateProfile({ name: 'Новое имя' }, signal()),
    ).resolves.toMatchObject({ name: 'Имя с сервера' });
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({
      method: 'PATCH',
      credentials: 'include',
      body: JSON.stringify({ name: 'Новое имя' }),
    });
    expect(fetch.mock.calls[0]?.[1]?.headers).not.toHaveProperty(
      'X-Requested-With',
    );
  });
  it('does not send unsupported lesson goals or contact fields', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const input = { name: 'Новое имя', targetScore: 200 };
    expect(() => updateProfile(input, signal())).toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });
});
