import { createFileRoute, redirect } from '@tanstack/react-router';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/dashboard')({
  head: () => pageHead('Главная', { noindex: true }),
  beforeLoad: () => {
    return redirect({ to: '/', replace: true });
  },
});
