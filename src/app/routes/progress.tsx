import { createFileRoute } from '@tanstack/react-router';
import { PlatformHomePage } from '@/pages/platform-home';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/progress')({
  head: () => pageHead('Мой прогресс'),
  component: () => <PlatformHomePage view="progress" />,
});
