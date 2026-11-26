import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/assignments')({
  beforeLoad: () => {
    return redirect({ to: '/library', statusCode: 308, replace: true });
  },
});
