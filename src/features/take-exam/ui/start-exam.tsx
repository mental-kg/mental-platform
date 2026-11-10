import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { attemptApi, mathAttemptApi } from '@/entities/exam-attempt';
import { Alert, Button, Checkbox } from '@/shared/ui';
import { errorMessage } from '@/shared/api';
const schema = z.object({
  ready: z.boolean().refine(Boolean, 'Подтвердите, что готовы начать.'),
});
export function StartExam({
  onStarted,
  kind = 'ort',
}: {
  onStarted: (id: string) => void;
  kind?: 'ort' | 'math';
}) {
  const [key] = useState(() => crypto.randomUUID());
  const client = useQueryClient();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { ready: false },
  });
  const mutation = useMutation({
    mutationFn: () =>
      kind === 'math' ? mathAttemptApi.create(key) : attemptApi.create(key),
    onSuccess: (attempt) => {
      void client.invalidateQueries({
        queryKey: [kind === 'math' ? 'math-active-attempt' : 'active-attempt'],
      });
      onStarted(attempt.id);
    },
    retry: false,
    networkMode: 'always',
  });
  return (
    <form
      onSubmit={(event) => {
        void handleSubmit(() => {
          mutation.mutate();
        })(event);
      }}
      className="start-form"
    >
      <label className="ready-label">
        <Checkbox
          {...register('ready')}
          aria-invalid={Boolean(errors.ready)}
          aria-describedby={errors.ready ? 'ready-error' : undefined}
        />
        <span>
          {kind === 'math'
            ? 'Я понял(а) правила теста'
            : 'Я готов начать. Таймер запустится сразу.'}
        </span>
      </label>
      {errors.ready && (
        <p id="ready-error" role="alert" className="error-text">
          {errors.ready.message}
        </p>
      )}
      <Button type="submit" disabled={mutation.isPending} className="w-full">
        {mutation.isPending
          ? 'Создаём попытку…'
          : kind === 'math'
            ? 'Начать тестирование'
            : 'Начать бесплатный пробник'}
        <ArrowRight size={18} aria-hidden="true" />
      </Button>
      {mutation.isError && (
        <Alert
          variant="error"
          title="Не удалось начать экзамен"
          className="mt-4"
        >
          {errorMessage(mutation.error)}
        </Alert>
      )}
    </form>
  );
}
