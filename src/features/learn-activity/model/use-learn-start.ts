import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { ApiError } from '@/shared/api';
import {
  completeLearnTheory,
  learnSessionOptions,
  learnUnitOptions,
  startLearnSession,
  type LearnStart,
} from '@/entities/learning-path';

type Activity = LearnStart | { kind: 'theory_complete'; slug: string };

export function useLearnStart() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const starting = useRef(false);
  const mutation = useMutation({
    mutationFn: async (action: Activity) => {
      const signal = new AbortController().signal;
      if (action.kind === 'theory_complete') {
        const unit = await completeLearnTheory(action.slug, signal);
        client.setQueryData(learnUnitOptions(unit.slug).queryKey, unit);
        void client.invalidateQueries({
          queryKey: ['learn', 'path', unit.subjectSlug],
        });
        void client.invalidateQueries({ queryKey: ['learn', 'me'] });
        void client.invalidateQueries({ queryKey: ['learn', 'plan'] });
        return {
          session: await startLearnSession(
            { kind: 'unit', slug: unit.slug },
            signal,
          ),
        };
      }
      if (action.kind === 'unit') {
        const unit = await client.query({
          ...learnUnitOptions(action.slug),
          staleTime: 0,
        });
        if (
          unit.currentStep === 'theory' ||
          unit.currentStep === 'rework_theory'
        )
          return { theory: unit.slug };
      }
      return { session: await startLearnSession(action, signal) };
    },
    onSuccess: ({ session }) => {
      if (session) {
        client.setQueryData(
          learnSessionOptions(session.id).queryKey,
          (current) =>
            current && current.sequence > session.sequence ? current : session,
        );
      }
    },
    onSettled: () => {
      starting.current = false;
    },
    onError: (error, action) => {
      if (
        !(error instanceof ApiError) ||
        (error.status !== 409 && error.status !== 422)
      )
        return;
      if ('slug' in action) {
        void client.invalidateQueries({ queryKey: ['learn', 'path'] });
        void client.invalidateQueries({
          queryKey: learnUnitOptions(action.slug).queryKey,
        });
      }
    },
  });
  return {
    ...mutation,
    mutate: (action: Activity) => {
      if (starting.current) return;
      starting.current = true;
      mutation.mutate(action, {
        onSuccess: ({ session, theory }) => {
          if (theory)
            void navigate({
              to: '/path/units/$slug/theory',
              params: { slug: theory },
            });
          if (session)
            void navigate({
              to: '/learn/$sessionId',
              params: { sessionId: session.id },
            });
        },
      });
    },
  };
}
