import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import {
  learnSessionOptions,
  submitLearnAnswer,
  type LearnAnswer,
  type LearnReceipt,
} from '@/entities/learning-path';
import { ApiError } from '@/shared/api';
import { applyReceipt, receiptMatches } from './session-flow';

export function retrySameAnswer(error: unknown) {
  return (
    error instanceof ApiError &&
    (error.kind !== 'http' || error.status >= 500 || error.status === 429)
  );
}

export function useLearnAnswer(
  id: string,
  onReceipt: (receipt: LearnReceipt) => void,
) {
  const client = useQueryClient();
  const options = learnSessionOptions(id);
  const sending = useRef(false);
  const mutation = useMutation({
    mutationFn: async (answer: LearnAnswer) => {
      await client.cancelQueries({ queryKey: options.queryKey });
      const receipt = await submitLearnAnswer(
        id,
        answer,
        new AbortController().signal,
      );
      if (!receiptMatches(answer, receipt))
        throw new ApiError('http', 409, 'learn_sequence_conflict');
      return receipt;
    },
    onSuccess: (receipt) => {
      client.setQueryData(
        options.queryKey,
        (session) => session && applyReceipt(session, receipt),
      );
    },
    onError: async (error) => {
      if (
        error instanceof ApiError &&
        (error.status === 409 || error.status === 422)
      )
        await client.invalidateQueries({ queryKey: options.queryKey });
    },
    onSettled: () => {
      sending.current = false;
    },
  });
  function send(answer: LearnAnswer) {
    if (sending.current) return;
    sending.current = true;
    mutation.mutate(answer, { onSuccess: onReceipt });
  }
  return { mutation, send };
}
