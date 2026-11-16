import { createFileRoute, redirect } from '@tanstack/react-router';
import { pageHead } from '../lib/page-head';
export const Route = createFileRoute('/_public/ort/start')({
  head: () => pageHead('Пробный ОРТ онлайн', { noindex: true }),
  beforeLoad: () => {
    return redirect({ to: '/ort' });
  },
});
