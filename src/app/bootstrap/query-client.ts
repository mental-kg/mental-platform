import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { retryQuery } from '@/shared/api';
import {
  isSubscriptionRequired,
  subscriptionOptions,
} from '@/entities/subscription';
export function createQueryClient() {
  function recoverSubscription(error: unknown) {
    if (isSubscriptionRequired(error)) {
      void client.invalidateQueries({
        queryKey: subscriptionOptions().queryKey,
      });
    }
  }
  const client = new QueryClient({
    queryCache: new QueryCache({ onError: recoverSubscription }),
    mutationCache: new MutationCache({ onError: recoverSubscription }),
    defaultOptions: {
      queries: {
        staleTime: 30000,
        gcTime: 300000,
        retry: retryQuery,
        refetchOnWindowFocus: false,
      },
      mutations: { retry: false },
    },
  });
  return client;
}
