import { useContext, type ComponentProps } from 'react';
import { learnErrorMessage } from '@/entities/learning-path';
import { Button, ErrorRecoveryContext } from '@/shared/ui';
import { useLearnStart } from '../model/use-learn-start';

export function LearnActionError({ error }: { error: unknown }) {
  const recover = useContext(ErrorRecoveryContext);
  if (!error) return null;
  return (
    recover(error) ?? (
      <p className="learn-action-error" role="alert">
        {learnErrorMessage(error)}
      </p>
    )
  );
}

export function LearnStartButton({
  action,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, 'onClick' | 'loading'> & {
  action: Parameters<ReturnType<typeof useLearnStart>['mutate']>[0];
}) {
  const start = useLearnStart();
  return (
    <>
      <Button
        {...props}
        loading={start.isPending}
        onClick={() => {
          start.mutate(action);
        }}
      >
        {children}
      </Button>
      <LearnActionError error={start.error} />
    </>
  );
}
