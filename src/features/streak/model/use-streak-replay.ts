import { useEffect, useState } from 'react';
import {
  skipToken,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import type { StreakChange } from '@/shared/lib/streak-change';

type Surface = 'card' | 'chip';
type Replay = { change: StreakChange; expiresAt: number };
const keyFor = (surface: Surface) => ['streak-replay', surface] as const;

export function queueStreakReplay(client: QueryClient, change: StreakChange) {
  const replay = { change, expiresAt: performance.now() + 30_000 };
  client.setQueryData(keyFor('card'), replay);
  client.setQueryData(keyFor('chip'), replay);
}

export function useStreakReplay(
  surface: Surface,
  date: string | undefined,
  count: number | undefined,
) {
  const client = useQueryClient();
  const { data } = useQuery<Replay | null>({
    queryKey: keyFor(surface),
    queryFn: skipToken,
  });
  const [replay, setReplay] = useState<StreakChange>();
  useEffect(() => {
    if (!data || data.change.date !== date || data.change.after !== count)
      return;
    const frame = requestAnimationFrame((now) => {
      if (now < data.expiresAt) setReplay(data.change);
      client.setQueryData(keyFor(surface), null);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [client, count, data, date, surface]);
  return replay?.date === date && replay?.after === count ? replay : undefined;
}
