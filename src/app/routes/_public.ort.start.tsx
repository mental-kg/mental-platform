import { createFileRoute, redirect } from '@tanstack/react-router';
export const Route = createFileRoute('/_public/ort/start')({
  beforeLoad: () => {
    return redirect({ to: '/ort' });
  },
});
