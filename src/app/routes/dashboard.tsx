import { createFileRoute } from '@tanstack/react-router';
import { PlatformHomePage } from '@/pages/platform-home';

export const Route = createFileRoute('/dashboard')({
  component: PlatformHomePage,
});
