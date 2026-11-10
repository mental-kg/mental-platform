import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { ApiError, request } from '@/shared/api';
import { env } from '@/shared/config';

import {
  profilePatchSchema,
  type ProfilePatch,
  accountSchema,
  sessionSchema,
  credentialsSchema,
  type Credentials,
} from '../model/schema';

const transport = { baseUrl: env.authApiUrl, requestedWith: false };
export const sessionKey = ['session'] as const;

export async function getSession(signal: AbortSignal) {
  try {
    return await request('/me', sessionSchema, { ...transport, signal });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function sessionOptions() {
  return queryOptions({
    queryKey: sessionKey,
    queryFn: ({ signal }) => getSession(signal),
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    refetchInterval: 60_000,
  });
}

export async function signIn(
  credentials: Credentials,
  signal: AbortSignal,
  guestId?: string,
) {
  await request('/auth/login', accountSchema, {
    ...transport,
    signal,
    method: 'POST',
    headers: guestId ? { 'X-Guest-Id': z.uuid().parse(guestId) } : {},
    body: credentialsSchema.parse(credentials),
  });
  // Only enter the platform once the browser can use the server cookie.
  const session = await getSession(signal);
  if (session === null) throw new ApiError('http', 401);
  return session;
}

export async function signOut(signal: AbortSignal) {
  try {
    await request('/auth/logout', z.undefined(), {
      ...transport,
      signal,
      method: 'POST',
    });
  } catch (error) {
    // An expired session is already signed out; other failures stay visible.
    if (!(error instanceof ApiError && error.status === 401)) throw error;
  }
}

export function updateProfile(input: ProfilePatch, signal: AbortSignal) {
  return request('/me', sessionSchema, {
    ...transport,
    method: 'PATCH',
    body: profilePatchSchema.parse(input),
    signal,
  });
}
