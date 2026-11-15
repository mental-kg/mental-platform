import { createFileRoute } from '@tanstack/react-router';
import { PlatformHomePage } from '@/pages/platform-home';

export const Route = createFileRoute('/progress')({
  component: () => <PlatformHomePage view="progress" />,
});
