import { createFileRoute } from '@tanstack/react-router';
import { PlatformHomePage } from '@/pages/platform-home';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/')({
  head: () => pageHead('Главная', { noindex: true }),
  component: PlatformHomePage,
});
