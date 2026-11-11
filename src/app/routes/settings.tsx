import { createFileRoute } from '@tanstack/react-router';
import { AccountPreviewPage } from '@/pages/account-preview';
import { env } from '@/shared/config';
import { PlatformHomePage } from '@/pages/platform-home';

export const Route = createFileRoute('/settings')({
  beforeLoad: async () => {
    if (import.meta.env.DEV && env.accountPreview) {
      const { startMocks } = await import('../mocks/browser');
      await startMocks();
    }
  },
  component: Page,
});
function Page() {
  if (env.accountPreview) return <AccountPreviewPage view="settings" />;
  return <PlatformHomePage view="settings" />;
}
